## Purpose

Fija los límites de la aplicación respecto de OpenCode y de otros programas. La apertura de una terminal desde la aplicación se retiró (D-060).

## ADDED Requirements

### Requirement: No abrir programas externos

La aplicación MUST NOT iniciar terminales, intérpretes de comandos ni otros programas, y MUST NOT ofrecer un control para hacerlo.

#### Scenario: Sin control de terminal

- **WHEN** el usuario recorre cualquier sección de la aplicación
- **THEN** no hay ningún botón para abrir una terminal ni OpenCode

### Requirement: No incluir chat de IA ni acceso a los datos financieros

El sistema MUST NOT incluir un chat de IA integrado. La aplicación MUST NOT exponer a OpenCode ni a ningún proceso externo acceso de lectura o escritura a los datos financieros, ni permitir escritura directa sobre la base SQLite.

#### Scenario: Sin chat integrado

- **WHEN** el usuario recorre cualquier sección de la aplicación
- **THEN** no se presenta ninguna interfaz de conversación con un modelo de IA

#### Scenario: Sin acceso a datos

- **WHEN** el usuario ejecuta OpenCode por fuera de la aplicación
- **THEN** la aplicación no le transfiere datos financieros ni credenciales
