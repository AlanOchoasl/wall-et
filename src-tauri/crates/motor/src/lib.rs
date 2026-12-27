//! Motor compartido por el escritorio y la web (D-061): dominio, casos de uso,
//! persistencia y la lógica de cada comando. No depende de Tauri ni de la red.
pub mod application;
pub mod commands;
pub mod domain;
pub mod infrastructure;
