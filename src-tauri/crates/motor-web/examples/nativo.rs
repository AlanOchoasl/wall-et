//! Motor nativo por entrada estándar, para compararlo con el del navegador.
//! Cada línea es `[comando, argumentos]`; ver `scripts/check-motor-web.mjs`.
use std::io::{BufRead, Write};
use std::path::PathBuf;

use serde_json::{Value, json};
use wall_et_motor_web::dispatch;

fn main() {
    let path = PathBuf::from(std::env::args().nth(1).expect("falta la ruta de la base"));
    let mut output = std::io::stdout();
    for line in std::io::stdin().lock().lines() {
        let request: Value = serde_json::from_str(&line.unwrap()).unwrap();
        let command = request[0].as_str().unwrap();
        let answer = if command == "export_annual_summary" {
            dispatch::annual_summary_pdf(&path, request[1]["year"].as_str().unwrap())
                .map(|(name, bytes)| json!([name, bytes.len()]).to_string())
        } else {
            dispatch::invoke(&path, command, &request[1].to_string())
        };
        let answer =
            answer.map_or_else(|error| json!({ "error": error }), |ok| json!({ "ok": ok }));
        writeln!(output, "{answer}").unwrap();
    }
}
