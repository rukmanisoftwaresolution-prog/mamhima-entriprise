package com.mahimabilling.report;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import com.mahimabilling.common.ApiException;
import com.mahimabilling.common.BusinessTime;
import com.mahimabilling.common.Formats;
import com.mahimabilling.report.ReportTable.Column;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

@Component
public class ReportExporter {

    public byte[] toXlsx(ReportTable table, String periodLabel) {
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Report");
            Font bold = wb.createFont();
            bold.setBold(true);
            CellStyle title = wb.createCellStyle(); title.setFont(bold);
            CellStyle header = wb.createCellStyle(); header.setFont(bold); header.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            header.setFillPattern(FillPatternType.SOLID_FOREGROUND); header.setAlignment(HorizontalAlignment.CENTER);
            CellStyle money = wb.createCellStyle(); money.setDataFormat(wb.createDataFormat().getFormat("#,##0.00"));
            CellStyle moneyBold = wb.createCellStyle(); moneyBold.cloneStyleFrom(money); moneyBold.setFont(bold);
            CellStyle number = wb.createCellStyle(); number.setDataFormat(wb.createDataFormat().getFormat("#,##0.###"));
            CellStyle date = wb.createCellStyle(); date.setDataFormat(wb.createDataFormat().getFormat("dd-mm-yyyy"));
            CellStyle boldText = wb.createCellStyle(); boldText.setFont(bold);

            sheet.createRow(0).createCell(0).setCellValue(table.title());
            sheet.getRow(0).getCell(0).setCellStyle(title);
            sheet.createRow(1).createCell(0).setCellValue(periodLabel);

            int r = 3;
            Row head = sheet.createRow(r++);
            List<Column> cols = table.columns();
            for (int c = 0; c < cols.size(); c++) {
                Cell cell = head.createCell(c);
                cell.setCellValue(cols.get(c).label());
                cell.setCellStyle(header);
            }
            for (Map<String, Object> row : table.rows()) writeRow(sheet.createRow(r++), cols, row, money, number, date, null);
            if (table.totals() != null) writeRow(sheet.createRow(r), cols, table.totals(), moneyBold, number, date, boldText);
            for (int c = 0; c < cols.size(); c++) sheet.autoSizeColumn(c);
            wb.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new ApiException(org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR, "The Excel file could not be generated");
        }
    }

    private static void writeRow(Row row, List<Column> cols, Map<String, Object> values, CellStyle money, CellStyle number, CellStyle date, CellStyle text) {
        for (int c = 0; c < cols.size(); c++) {
            Object v = values.get(cols.get(c).key());
            if (v == null) continue;
            Cell cell = row.createCell(c);
            ReportTable.ColumnType type = v instanceof String ? ReportTable.ColumnType.text : cols.get(c).type();
            switch (type) {
                case money -> { cell.setCellValue(((BigDecimal) v).doubleValue()); cell.setCellStyle(money); }
                case number -> { cell.setCellValue(((Number) v).doubleValue()); cell.setCellStyle(number); }
                case date -> { cell.setCellValue((LocalDate) v); cell.setCellStyle(date); }
                default -> { cell.setCellValue(String.valueOf(v)); if (text != null) cell.setCellStyle(text); }
            }
        }
    }

    public byte[] toPdf(ReportTable table, String periodLabel) {
        StringBuilder h = new StringBuilder("<html xmlns=\"http://www.w3.org/1999/xhtml\"><head><meta charset=\"UTF-8\"/><style>")
            .append("@page { size: A4 landscape; margin: 10mm; @bottom-right { content: \"Page \" counter(page) \" of \" counter(pages); font-size: 7pt; } }")
            .append("body { font-family: Helvetica, Arial, sans-serif; font-size: 8pt; } h1 { font-size: 14pt; margin: 0 0 2pt 0; }")
            .append("table { width: 100%; border-collapse: collapse; margin-top: 8pt; } th, td { border: 0.5pt solid #444; padding: 2pt 3pt; }")
            .append("th { background: #e8e8e8; } .r { text-align: right; } tr.t td { font-weight: bold; background: #f4f4f4; }")
            .append("</style></head><body><h1>").append(e(table.title())).append("</h1><div>").append(e(periodLabel)).append(" &#160;|&#160; Generated ")
            .append(DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm").format(ZonedDateTime.now(BusinessTime.ZONE))).append(" IST</div><table><thead><tr>");
        for (Column c : table.columns()) h.append("<th>").append(e(c.label())).append("</th>");
        h.append("</tr></thead><tbody>");
        for (Map<String, Object> row : table.rows()) appendRow(h, table.columns(), row, "");
        if (table.totals() != null) appendRow(h, table.columns(), table.totals(), "t");
        h.append("</tbody></table></body></html>");
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PdfRendererBuilder builder = new PdfRendererBuilder();
            builder.useFastMode();
            builder.withHtmlContent(h.toString(), null);
            builder.toStream(out);
            builder.run();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new ApiException(org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR, "The PDF could not be generated");
        }
    }

    private static void appendRow(StringBuilder h, List<Column> cols, Map<String, Object> row, String css) {
        h.append("<tr class=\"").append(css).append("\">");
        for (Column c : cols) {
            Object v = row.get(c.key());
            String text = v == null ? "" : v instanceof String s ? s : switch (c.type()) {
                case money -> Formats.money((BigDecimal) v);
                case number -> v instanceof BigDecimal b ? Formats.quantity(b) : String.valueOf(v);
                case date -> Formats.date((LocalDate) v);
                default -> String.valueOf(v);
            };
            h.append("<td").append(c.type() == ReportTable.ColumnType.money || c.type() == ReportTable.ColumnType.number ? " class=\"r\"" : "").append(">")
                .append(e(text)).append("</td>");
        }
        h.append("</tr>");
    }

    private static String e(String s) { return HtmlUtils.htmlEscape(s == null ? "" : s, "UTF-8"); }
}
