//! End-to-end tests for the `yayl-cli` binary. Each test spawns the real
//! executable, so argument parsing, error mapping, and exit codes are covered.

use std::path::{Path, PathBuf};
use std::process::{Command, Output};
use std::time::{SystemTime, UNIX_EPOCH};

const BIN: &str = env!("CARGO_BIN_EXE_yayl-cli");

struct TempDir(PathBuf);

impl TempDir {
    fn new(tag: &str) -> Self {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let path =
            std::env::temp_dir().join(format!("yayl-cli-{tag}-{}-{nanos}", std::process::id()));
        std::fs::create_dir_all(&path).unwrap();
        Self(path)
    }

    fn path(&self) -> &Path {
        &self.0
    }

    fn write(&self, name: &str, body: &[u8]) -> PathBuf {
        let path = self.0.join(name);
        std::fs::write(&path, body).unwrap();
        path
    }
}

impl Drop for TempDir {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn run(args: &[&str]) -> Output {
    Command::new(BIN)
        .args(args)
        .output()
        .expect("failed to spawn yayl-cli")
}

fn stdout(output: &Output) -> String {
    String::from_utf8_lossy(&output.stdout).into_owned()
}

fn stderr(output: &Output) -> String {
    String::from_utf8_lossy(&output.stderr).into_owned()
}

fn arg(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

#[test]
fn hash_prints_the_crc64_of_a_file() {
    let dir = TempDir::new("hash");
    let file = dir.write("sample.bin", b"123456789");
    let output = run(&["hash", &arg(&file)]);

    assert!(output.status.success(), "{}", stderr(&output));
    assert_eq!(stdout(&output).trim(), "11051210869376104954");

    let empty = dir.write("empty.bin", b"");
    let output = run(&["hash", &arg(&empty)]);
    assert!(output.status.success(), "{}", stderr(&output));
    assert_eq!(stdout(&output).trim(), "0");
}

#[test]
fn hash_reports_a_missing_file() {
    let dir = TempDir::new("hash-missing");
    let output = run(&["hash", &arg(&dir.path().join("nope.bin"))]);

    assert!(!output.status.success());
    assert!(
        stderr(&output).contains("error [io]"),
        "{}",
        stderr(&output)
    );
}

#[test]
fn manifest_summarizes_a_local_file() {
    let dir = TempDir::new("manifest");
    let manifest = dir.write(
        "manifest.json",
        br#"{"source":"/Demo_EN_1.0.0-game","file":[
          {"path":"/a.bin","hash":"1","size":"10"},
          {"path":"/b/c.bin","hash":"2","size":"32"}
        ]}"#,
    );

    let output = run(&["manifest", &arg(&manifest)]);
    assert!(output.status.success(), "{}", stderr(&output));

    let text = stdout(&output);
    assert!(text.contains("source: /Demo_EN_1.0.0-game"), "{text}");
    assert!(text.contains("files: 2"), "{text}");
    assert!(text.contains("bytes: 42"), "{text}");
    assert!(text.contains("size: 42 B"), "{text}");
}

#[test]
fn manifest_rejects_invalid_json_with_a_stable_error() {
    let dir = TempDir::new("manifest-bad");
    let manifest = dir.write("manifest.json", b"{not json");

    let output = run(&["manifest", &arg(&manifest)]);
    assert!(!output.status.success());
    assert!(
        stderr(&output).contains("error [manifest]"),
        "{}",
        stderr(&output)
    );
}

#[test]
fn plan_round_trips_a_local_manifest() {
    let dir = TempDir::new("plan");
    let manifest = dir.write(
        "manifest.json",
        br#"{"source":"/Demo_EN_1.0.0-game","file":[
          {"path":"/a.bin","hash":"1","size":"10"},
          {"path":"/b/c.bin","hash":"2","size":"32"}
        ]}"#,
    );
    let root = dir.path().join("game");
    let output = run(&["plan", &arg(&manifest), "--root", &arg(&root)]);

    assert!(output.status.success(), "{}", stderr(&output));
    let text = stdout(&output);
    assert!(text.contains("download: 42 B"), "{text}");
    assert!(text.contains("install: 42 B"), "{text}");
    assert!(text.contains("enough_space: true"), "{text}");
    assert!(text.contains("existing_install: false"), "{text}");
    assert!(text.contains("root: "), "{text}");
}

#[test]
fn plan_requires_a_root_argument() {
    let dir = TempDir::new("plan-missing-root");
    let manifest = dir.write(
        "manifest.json",
        br#"{"source":"/Demo","file":[{"path":"/a.bin","hash":"1","size":"1"}]}"#,
    );

    let output = run(&["plan", &arg(&manifest)]);
    assert!(!output.status.success());
    assert!(
        stderr(&output).contains("error [invalid_input]"),
        "{}",
        stderr(&output)
    );
    assert!(stderr(&output).contains("--root"), "{}", stderr(&output));
}

#[test]
fn disk_reports_space_for_an_existing_directory() {
    let dir = TempDir::new("disk");
    let output = run(&["disk", &arg(dir.path())]);

    assert!(output.status.success(), "{}", stderr(&output));
    let text = stdout(&output);
    assert!(text.contains("drive: "), "{text}");
    assert!(text.contains("free: "), "{text}");
    assert!(text.contains("total: "), "{text}");
}

#[test]
fn no_arguments_prints_usage_and_fails() {
    let output = run(&[]);

    assert!(!output.status.success());
    assert!(stderr(&output).contains("Commands:"), "{}", stderr(&output));
}

#[test]
fn help_exits_zero() {
    let output = run(&["--help"]);

    assert!(output.status.success());
    assert!(stderr(&output).contains("Commands:"), "{}", stderr(&output));
}

#[test]
fn unknown_command_fails_with_the_name() {
    let output = run(&["nope"]);

    assert!(!output.status.success());
    let text = stderr(&output);
    assert!(text.contains("unknown command: nope"), "{text}");
}
