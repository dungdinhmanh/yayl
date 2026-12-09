//! Compiles the Slint UI and embeds the official game icons.
//!
//! The repository already tracks the game icons as shortcut resources under
//! `apps/desktop/public/icons`; decoding them at build time keeps the runtime
//! free of image codecs and needs no network access at startup.

use std::path::PathBuf;

fn main() {
    let manifest = PathBuf::from(std::env::var_os("CARGO_MANIFEST_DIR").unwrap());
    let out = PathBuf::from(std::env::var_os("OUT_DIR").unwrap());
    let icons = manifest.join("..").join("desktop").join("public").join("icons");

    let mut source = String::new();
    for (name, file) in [("ARKNIGHTS_LOGO", "arknights.ico"), ("STELLA_LOGO", "stella.ico")] {
        let path = icons.join(file);
        println!("cargo:rerun-if-changed={}", path.display());
        let image = image::open(&path)
            .unwrap_or_else(|error| panic!("cannot read {}: {error}", path.display()))
            .to_rgba8();
        let raw = out.join(format!("{}.rgba", name.to_ascii_lowercase()));
        std::fs::write(&raw, image.as_raw()).expect("write decoded icon");
        source.push_str(&format!(
            "pub const {name}: (&[u8], u32, u32) = (include_bytes!(\"{}\"), {}, {});\n",
            raw.display().to_string().replace('\\', "/"),
            image.width(),
            image.height()
        ));
    }
    std::fs::write(out.join("icons.rs"), source).expect("write icons.rs");

    let config = slint_build::CompilerConfiguration::new()
        .with_style("fluent".into())
        .with_library_paths(std::collections::HashMap::from([(
            "material".into(),
            manifest.join("vendor/material-1.1.0/material.slint"),
        )]));
    slint_build::compile_with_config("ui/app.slint", config).expect("compile Material launcher UI");
}
