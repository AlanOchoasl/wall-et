//! Renderizador del PDF anual: distribuye y serializa un `AnnualDocument` sin decidir su contenido.

use printpdf::{
    Mm, Op, ParsedFont, PdfDocument, PdfFontHandle, PdfPage, PdfSaveOptions, Point, Pt, TextItem,
};

use crate::application::investment_pdf::{
    AnnualDocument, COLUMN_HEADERS, EMPTY_MONTH_TEXT, MonthBlock, Row,
};
use crate::domain::error::DomainError;

const PAGE_WIDTH_MM: f32 = 297.0;
const PAGE_HEIGHT_MM: f32 = 210.0;
const MARGIN_MM: f32 = 12.0;
const COLUMN_WIDTHS_MM: [f32; 7] = [39.0, 18.0, 20.0, 52.0, 40.0, 52.0, 52.0];
const COLUMN_GAP_MM: f32 = 3.0;
const HEADER_Y_MM: f32 = 162.0;
const FIRST_ROW_Y_MM: f32 = 153.0;
const TEXT_SIZE_PT: f32 = 8.0;
const LINE_HEIGHT_MM: f32 = 4.0;
const ROW_GAP_MM: f32 = 2.5;
const MM_PER_PT: f32 = 25.4 / 72.0;

const REGULAR_FONT: &[u8] =
    include_bytes!("../../../src/assets/fonts/plus-jakarta-sans/PlusJakartaSans-Regular.ttf");
const SEMIBOLD_FONT: &[u8] =
    include_bytes!("../../../src/assets/fonts/plus-jakarta-sans/PlusJakartaSans-SemiBold.ttf");

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Weight {
    Regular,
    Semibold,
}

#[derive(Debug)]
struct PlacedText {
    x: f32,
    y: f32,
    size: f32,
    weight: Weight,
    text: String,
}

type PageLayout = Vec<PlacedText>;

pub fn render_annual_pdf(document: &AnnualDocument) -> Result<Vec<u8>, DomainError> {
    let regular = load_font(REGULAR_FONT)?;
    let semibold = load_font(SEMIBOLD_FONT)?;
    let layouts = layout_document(document, &regular);

    let mut pdf = PdfDocument::new(document.title);
    let regular_id = pdf.add_font(&regular);
    let semibold_id = pdf.add_font(&semibold);
    let pages = layouts
        .into_iter()
        .map(|layout| {
            let ops = layout
                .into_iter()
                .flat_map(|text| {
                    let font_id = match text.weight {
                        Weight::Regular => &regular_id,
                        Weight::Semibold => &semibold_id,
                    };
                    text_ops(text, font_id)
                })
                .collect();
            PdfPage::new(Mm(PAGE_WIDTH_MM), Mm(PAGE_HEIGHT_MM), ops)
        })
        .collect();

    Ok(pdf
        .with_pages(pages)
        .save(&PdfSaveOptions::default(), &mut Vec::new()))
}

fn load_font(bytes: &[u8]) -> Result<ParsedFont, DomainError> {
    ParsedFont::from_bytes(bytes, 0, &mut Vec::new())
        .ok_or_else(|| DomainError::Internal("no se pudo cargar la fuente del PDF".to_owned()))
}

fn text_ops(text: PlacedText, font_id: &printpdf::FontId) -> [Op; 5] {
    [
        Op::StartTextSection,
        Op::SetTextCursor {
            pos: Point {
                x: Mm(text.x).into(),
                y: Mm(text.y).into(),
            },
        },
        Op::SetFont {
            font: PdfFontHandle::External(font_id.clone()),
            size: Pt(text.size),
        },
        Op::ShowText {
            items: vec![TextItem::Text(text.text)],
        },
        Op::EndTextSection,
    ]
}

fn layout_document(document: &AnnualDocument, font: &ParsedFont) -> Vec<PageLayout> {
    document
        .months
        .iter()
        .flat_map(|month| layout_month(document, month, font))
        .collect()
}

/// Cada mes comienza en una página nueva; si no entra, continúa repitiendo los encabezados.
fn layout_month(
    document: &AnnualDocument,
    month: &MonthBlock,
    font: &ParsedFont,
) -> Vec<PageLayout> {
    let mut pages = Vec::new();
    let mut page = page_header(document, month);
    let mut y = FIRST_ROW_Y_MM;

    if month.rows.is_empty() {
        page.push(body_text(MARGIN_MM, y, EMPTY_MONTH_TEXT.to_owned()));
    }

    for row in &month.rows {
        let cells = wrap_row(row, font);
        let line_count = cells.iter().map(Vec::len).max().unwrap_or(0);
        let height = line_count as f32 * LINE_HEIGHT_MM;

        if y < FIRST_ROW_Y_MM && y - height < MARGIN_MM {
            pages.push(std::mem::replace(&mut page, page_header(document, month)));
            y = FIRST_ROW_Y_MM;
        }

        let mut x = MARGIN_MM;
        for (lines, width) in cells.into_iter().zip(COLUMN_WIDTHS_MM) {
            for (index, line) in lines.into_iter().enumerate() {
                page.push(body_text(x, y - index as f32 * LINE_HEIGHT_MM, line));
            }
            x += width;
        }
        y -= height + ROW_GAP_MM;
    }

    pages.push(page);
    pages
}

fn page_header(document: &AnnualDocument, month: &MonthBlock) -> PageLayout {
    let text = |x, y, size, weight, text: &str| PlacedText {
        x,
        y,
        size,
        weight,
        text: text.to_owned(),
    };
    let mut page = vec![
        text(MARGIN_MM, 194.0, 14.0, Weight::Semibold, document.title),
        text(MARGIN_MM, 187.0, 9.0, Weight::Regular, &document.exercise),
        text(MARGIN_MM, 174.0, 12.0, Weight::Semibold, month.label),
    ];

    let mut x = MARGIN_MM;
    for (header, width) in COLUMN_HEADERS.into_iter().zip(COLUMN_WIDTHS_MM) {
        page.push(text(x, HEADER_Y_MM, TEXT_SIZE_PT, Weight::Semibold, header));
        x += width;
    }
    page
}

fn body_text(x: f32, y: f32, text: String) -> PlacedText {
    PlacedText {
        x,
        y,
        size: TEXT_SIZE_PT,
        weight: Weight::Regular,
        text,
    }
}

fn wrap_row(row: &Row, font: &ParsedFont) -> Vec<Vec<String>> {
    row.iter()
        .zip(COLUMN_WIDTHS_MM)
        .map(|(cell, width)| {
            cell.iter()
                .flat_map(|paragraph| wrap_text(paragraph, width - COLUMN_GAP_MM, font))
                .collect()
        })
        .collect()
}

/// Divide por espacios y, si una palabra no entra en la columna, por caracteres. Nunca recorta.
fn wrap_text(text: &str, max_width: f32, font: &ParsedFont) -> Vec<String> {
    let mut lines = Vec::new();
    let mut line = String::new();

    for word in text.split(' ') {
        let candidate = if line.is_empty() {
            word.to_owned()
        } else {
            format!("{line} {word}")
        };
        if text_width(&candidate, font) <= max_width {
            line = candidate;
            continue;
        }

        if !line.is_empty() {
            lines.push(std::mem::take(&mut line));
        }
        for character in word.chars() {
            line.push(character);
            if text_width(&line, font) > max_width && line.chars().count() > 1 {
                line.pop();
                lines.push(std::mem::replace(&mut line, character.to_string()));
            }
        }
    }

    lines.push(line);
    lines
}

fn text_width(text: &str, font: &ParsedFont) -> f32 {
    let units: f32 = text
        .chars()
        .map(|character| {
            let glyph = font.lookup_glyph_index(u32::from(character)).unwrap_or(0);
            f32::from(font.get_horizontal_advance(glyph))
        })
        .sum();

    units / f32::from(font.font_metrics.units_per_em) * TEXT_SIZE_PT * MM_PER_PT
}

#[cfg(test)]
mod tests {
    use super::*;

    const MONTHS: [&str; 12] = [
        "Enero",
        "Febrero",
        "Marzo",
        "Abril",
        "Mayo",
        "Junio",
        "Julio",
        "Agosto",
        "Septiembre",
        "Octubre",
        "Noviembre",
        "Diciembre",
    ];

    fn row(capital: &str) -> Row {
        let routes = |value: &str| {
            vec![
                "Definitivo: no disponible".to_owned(),
                format!("Provisional: {value}"),
            ]
        };
        [
            vec![capital.to_owned()],
            vec!["30,00 %".to_owned()],
            vec!["7 días".to_owned()],
            routes("ARS 42000,00 ÷ 73"),
            vec!["ARS 100,00 ÷ 3".to_owned()],
            routes("ARS 42000,00 ÷ 73"),
            routes("Déficit de ARS 123456789,00 ÷ 219"),
        ]
    }

    fn document(january: Vec<Row>) -> AnnualDocument {
        let mut months: Vec<_> = MONTHS
            .into_iter()
            .map(|label| MonthBlock {
                label,
                rows: Vec::new(),
            })
            .collect();
        months[0].rows = january;
        AnnualDocument {
            title: "Wall-et",
            exercise: "Ejercicio 2026".to_owned(),
            months,
        }
    }

    fn font() -> ParsedFont {
        load_font(REGULAR_FONT).unwrap()
    }

    fn contains(page: &PageLayout, text: &str) -> bool {
        page.iter().any(|placed| placed.text == text)
    }

    #[test]
    fn ejercicio_vacio_genera_doce_paginas_con_encabezados() {
        let pages = layout_document(&document(Vec::new()), &font());

        assert_eq!(pages.len(), 12);
        for (page, month) in pages.iter().zip(MONTHS) {
            for text in ["Wall-et", "Ejercicio 2026", month, EMPTY_MONTH_TEXT] {
                assert!(contains(page, text), "falta {text}");
            }
            assert!(COLUMN_HEADERS.iter().all(|header| contains(page, header)));
        }
    }

    #[test]
    fn mes_extenso_continua_en_otra_pagina_sin_perder_filas_ni_salir_del_margen() {
        let capitals: Vec<_> = (1..=60).map(|n| format!("ARS {n},00")).collect();
        let pages = layout_document(
            &document(capitals.iter().map(|capital| row(capital)).collect()),
            &font(),
        );
        let january: Vec<_> = pages
            .iter()
            .filter(|page| contains(page, "Enero"))
            .collect();

        assert!(january.len() > 1);
        assert_eq!(pages.len(), january.len() + 11);
        let printed: Vec<_> = january
            .iter()
            .flat_map(|page| page.iter())
            .map(|placed| placed.text.clone())
            .filter(|text| capitals.contains(text))
            .collect();
        assert_eq!(printed, capitals);
        assert!(pages.iter().flatten().all(|placed| placed.y >= MARGIN_MM));
        assert!(
            january
                .iter()
                .all(|page| contains(page, "cobertura de gastos"))
        );
    }

    #[test]
    fn el_ajuste_de_linea_respeta_el_ancho_y_conserva_todo_el_texto() {
        let font = font();
        let long_number = "9".repeat(60);
        for text in [
            "Provisional: Déficit de ARS 123456789,00 ÷ 219",
            long_number.as_str(),
        ] {
            let lines = wrap_text(text, 49.0, &font);

            assert!(lines.len() > 1);
            assert!(lines.iter().all(|line| text_width(line, &font) <= 49.0));
            assert_eq!(lines.concat().replace(' ', ""), text.replace(' ', ""));
        }
    }

    #[test]
    fn columnas_y_encabezados_entran_en_la_pagina() {
        let font = load_font(SEMIBOLD_FONT).unwrap();

        assert!(COLUMN_WIDTHS_MM.iter().sum::<f32>() <= PAGE_WIDTH_MM - 2.0 * MARGIN_MM);
        for (header, width) in COLUMN_HEADERS.into_iter().zip(COLUMN_WIDTHS_MM) {
            assert!(text_width(header, &font) <= width - COLUMN_GAP_MM);
        }
    }

    #[test]
    fn la_fuente_incluye_los_caracteres_del_documento() {
        let font = font();
        for character in "áéíóú÷%,-:0123456789".chars() {
            assert!(
                font.lookup_glyph_index(u32::from(character))
                    .is_some_and(|glyph| glyph != 0),
                "falta {character}"
            );
        }
    }

    #[test]
    fn serializa_un_pdf_con_una_pagina_por_mes() {
        let bytes = render_annual_pdf(&document(vec![row("ARS 1,00")])).unwrap();
        let parsed = PdfDocument::parse(
            &bytes,
            &printpdf::PdfParseOptions::default(),
            &mut Vec::new(),
        )
        .unwrap();

        assert!(bytes.starts_with(b"%PDF-"));
        assert_eq!(parsed.pages.len(), 12);
    }
}
