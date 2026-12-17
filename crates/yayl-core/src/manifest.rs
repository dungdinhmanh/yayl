//! Official Yostar manifest parsing.

use crate::crc64;
use crate::error::{Error, Result};
use crate::path::{normalize_manifest_path, path_key};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RawManifest {
    #[serde(default)]
    pub source: String,
    pub file: Vec<RawManifestFile>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RawManifestFile {
    pub path: String,
    pub hash: String,
    pub size: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ManifestEntry {
    /// Validated path relative to the install root.
    pub relative: PathBuf,
    /// Original manifest path, kept for diagnostics.
    pub original_path: String,
    pub size: u64,
    pub crc64: u64,
}

#[derive(Debug, Clone)]
pub struct Manifest {
    pub source: String,
    pub files: Vec<ManifestEntry>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct ManifestSummary {
    pub files: usize,
    pub total_bytes: u64,
}

impl Manifest {
    pub fn empty() -> Self {
        Self {
            source: String::new(),
            files: Vec::new(),
        }
    }

    pub fn parse(json: &str) -> Result<Self> {
        let raw: RawManifest = serde_json::from_str(json)?;
        Self::from_raw(raw)
    }

    pub fn from_raw(raw: RawManifest) -> Result<Self> {
        if raw.file.is_empty() {
            return Err(Error::manifest("manifest contains no files"));
        }

        let mut files = Vec::with_capacity(raw.file.len());
        let mut seen: HashMap<String, (u64, u64)> = HashMap::with_capacity(raw.file.len());
        let mut total = 0u64;

        for (index, item) in raw.file.into_iter().enumerate() {
            let relative = normalize_manifest_path(&item.path).map_err(|error| {
                Error::manifest(format!("file #{index} ({}): {}", item.path, error.message))
            })?;

            let size = item.size.trim().parse::<u64>().map_err(|_| {
                Error::manifest(format!("file #{index} has an invalid size: {}", item.size))
            })?;
            let crc64 = item.hash.trim().parse::<u64>().map_err(|_| {
                Error::manifest(format!("file #{index} has an invalid hash: {}", item.hash))
            })?;

            let key = path_key(&relative);
            if let Some(&(seen_size, seen_crc64)) = seen.get(&key) {
                // Live manifests can list the same file twice under different
                // leading-slash spellings (`//x` and `/x`). Keep one entry when
                // size and hash agree; reject genuine conflicts.
                if seen_size == size && seen_crc64 == crc64 {
                    continue;
                }
                return Err(Error::manifest(format!(
                    "conflicting duplicate manifest path: {key}"
                )));
            }
            seen.insert(key, (size, crc64));

            total = total.checked_add(size).ok_or_else(|| {
                Error::manifest(format!("manifest total size overflows at file #{index}"))
            })?;

            files.push(ManifestEntry {
                relative,
                original_path: item.path,
                size,
                crc64,
            });
        }

        Ok(Self {
            source: raw.source,
            files,
        })
    }

    pub fn summary(&self) -> ManifestSummary {
        ManifestSummary {
            files: self.files.len(),
            total_bytes: self.total_bytes(),
        }
    }

    pub fn total_bytes(&self) -> u64 {
        self.files
            .iter()
            .fold(0u64, |total, file| total.saturating_add(file.size))
    }

    /// Build a download URL. `base` is the CDN root; path segments are encoded.
    pub fn file_url(&self, base: &str, entry: &ManifestEntry) -> String {
        let base = base.trim_end_matches('/');
        let source = self.source.trim_matches('/');
        if source.is_empty() {
            return format!("{}/{}", base, encode_relative_path(&entry.relative));
        }
        format!(
            "{}/{}/{}",
            base,
            encode_path_text(source),
            encode_relative_path(&entry.relative)
        )
    }
}

pub async fn fetch_manifest(client: &reqwest::Client, url: &str) -> Result<Manifest> {
    let response = client.get(url).send().await?;
    let status = response.status();
    if !status.is_success() {
        return Err(Error::new(
            crate::error::ErrorCode::Http,
            format!("manifest request failed with HTTP {status}"),
        ));
    }
    let body = response.text().await?;
    Manifest::parse(&body)
}

pub fn load_manifest(path: &Path) -> Result<Manifest> {
    let body = std::fs::read_to_string(path)?;
    Manifest::parse(&body)
}

pub fn verify_entry(path: &Path, expected: u64) -> Result<bool> {
    Ok(crc64::crc64_file_blocking(path)? == expected)
}

/// Percent-encode every byte except unreserved characters and `/`.
pub fn encode_relative_path(path: &Path) -> String {
    let text = path
        .components()
        .map(|part| part.as_os_str().to_string_lossy())
        .collect::<Vec<_>>()
        .join("/");
    encode_path_text(&text)
}

pub fn encode_path_text(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for byte in text.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' | b'/' => {
                out.push(byte as char)
            }
            _ => {
                out.push('%');
                out.push(hex(byte >> 4));
                out.push(hex(byte & 0x0F));
            }
        }
    }
    out
}

fn hex(value: u8) -> char {
    match value {
        0..=9 => (b'0' + value) as char,
        _ => (b'A' + value - 10) as char,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE: &str = r#"{
      "source": "/StellaSora_EN_1.13.0-game",
      "file": [
        {"path": "/StellaSora_Data/app.info", "hash": "15720943726513824584", "size": "37"},
        {"path": "/UnityPlayer.dll", "hash": "6400349585758476319", "size": "31006120"}
      ]
    }"#;

    #[test]
    fn parses_and_sums() {
        let manifest = Manifest::parse(SAMPLE).unwrap();
        assert_eq!(manifest.source, "/StellaSora_EN_1.13.0-game");
        assert_eq!(manifest.files.len(), 2);
        assert_eq!(manifest.total_bytes(), 37 + 31_006_120);
        assert_eq!(manifest.files[0].crc64, 15_720_943_726_513_824_584);
    }

    #[test]
    fn loads_a_manifest_file_and_checks_one_entry() {
        let dir = tempfile::tempdir().unwrap();
        let manifest_path = dir.path().join("manifest.json");
        std::fs::write(&manifest_path, SAMPLE).unwrap();
        let manifest = load_manifest(&manifest_path).unwrap();
        assert_eq!(manifest.files.len(), 2);

        let file = dir.path().join("app.info");
        let zeros = vec![0u8; 37];
        std::fs::write(&file, &zeros).unwrap();
        let expected = crc64::crc64(&zeros);
        assert!(verify_entry(&file, expected).unwrap());
        assert!(!verify_entry(&file, expected ^ 1).unwrap());
    }

    async fn serve_once(head: String, body: Vec<u8>) -> (u16, tokio::task::JoinHandle<()>) {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        use tokio::net::TcpListener;

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = listener.local_addr().unwrap().port();
        let handle = tokio::spawn(async move {
            let (mut socket, _) = listener.accept().await.unwrap();
            let mut buffer = [0u8; 4096];
            let _ = socket.read(&mut buffer).await.unwrap();
            socket.write_all(head.as_bytes()).await.unwrap();
            socket.write_all(&body).await.unwrap();
            let _ = socket.shutdown().await;
        });
        (port, handle)
    }

    #[tokio::test]
    async fn fetches_a_manifest_over_http() {
        let head = format!(
            "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            SAMPLE.len()
        );
        let (port, server) = serve_once(head, SAMPLE.as_bytes().to_vec()).await;
        let client = reqwest::Client::builder().no_proxy().build().unwrap();
        let manifest = fetch_manifest(&client, &format!("http://127.0.0.1:{port}/manifest.json"))
            .await
            .unwrap();
        assert_eq!(manifest.source, "/StellaSora_EN_1.13.0-game");
        assert_eq!(manifest.total_bytes(), 37 + 31_006_120);
        server.await.unwrap();
    }

    #[tokio::test]
    async fn fetch_manifest_reports_http_errors() {
        let (port, server) = serve_once(
            "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".to_owned(),
            Vec::new(),
        )
        .await;
        let client = reqwest::Client::builder().no_proxy().build().unwrap();
        let error = fetch_manifest(&client, &format!("http://127.0.0.1:{port}/manifest.json"))
            .await
            .unwrap_err();
        assert_eq!(error.code, crate::error::ErrorCode::Http);
        assert!(error.message.contains("404"), "{}", error.message);
        server.await.unwrap();
    }

    #[test]
    fn rejects_total_size_overflow() {
        let overflow = r#"{"source":"","file":[
          {"path":"/a","hash":"1","size":"18446744073709551615"},
          {"path":"/b","hash":"2","size":"1"}
        ]}"#;
        assert!(Manifest::parse(overflow).is_err());
    }

    #[test]
    fn rejects_duplicates_and_traversal() {
        for (path_a, hash_a, size_a, path_b, hash_b, size_b) in [
            ("/a", "1", "1", "/a", "2", "2"),
            ("/a", "1", "1", "//a", "1", "2"),
            ("/a", "1", "1", "//a", "2", "1"),
        ] {
            let duplicate = format!(
                r#"{{"source":"","file":[
                  {{"path":"{path_a}","hash":"{hash_a}","size":"{size_a}"}},
                  {{"path":"{path_b}","hash":"{hash_b}","size":"{size_b}"}}
                ]}}"#
            );
            assert!(Manifest::parse(&duplicate).is_err());
        }

        let traversal = r#"{"source":"","file":[
          {"path":"/../evil","hash":"1","size":"1"}
        ]}"#;
        assert!(Manifest::parse(traversal).is_err());
    }

    #[test]
    fn collapses_identical_duplicate_paths() {
        // Shape seen in the live Arknights EN 043.0.0 manifest: `//x` and
        // `/x` with the same hash and size. Keep one entry and count it once.
        let duplicate = r#"{"source":"/Arknights_EN-043.0.0-game","file":[
          {"path":"//Arknights.exe","hash":"7513237676524996302","size":"675304"},
          {"path":"/Arknights.exe","hash":"7513237676524996302","size":"675304"},
          {"path":"/a/b.txt","hash":"0","size":"0"}
        ]}"#;
        let manifest = Manifest::parse(duplicate).unwrap();
        assert_eq!(manifest.files.len(), 2);
        assert_eq!(manifest.total_bytes(), 675_304);
        assert_eq!(manifest.files[0].relative, PathBuf::from("Arknights.exe"));
        assert_eq!(manifest.files[0].original_path, "//Arknights.exe");
        assert_eq!(manifest.files[1].relative, PathBuf::from("a/b.txt"));
    }

    #[test]
    fn encodes_reserved_url_characters() {
        assert_eq!(
            encode_path_text("a b/#c?d/é.unity3d"),
            "a%20b/%23c%3Fd/%C3%A9.unity3d"
        );
    }

    #[test]
    fn file_url_includes_the_manifest_source() {
        let manifest = Manifest::parse(SAMPLE).unwrap();
        let entry = &manifest.files[0];
        assert_eq!(
            manifest.file_url("https://cdn.example.com/", entry),
            "https://cdn.example.com/StellaSora_EN_1.13.0-game/StellaSora_Data/app.info"
        );
    }

    #[test]
    fn file_url_handles_a_missing_source() {
        let manifest =
            Manifest::parse(r#"{"source":"","file":[{"path":"/a b.txt","hash":"1","size":"1"}]}"#)
                .unwrap();
        assert_eq!(
            manifest.file_url("https://cdn.example.com", &manifest.files[0]),
            "https://cdn.example.com/a%20b.txt"
        );
    }
}
