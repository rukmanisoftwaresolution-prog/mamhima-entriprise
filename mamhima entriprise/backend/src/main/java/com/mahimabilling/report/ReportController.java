package com.mahimabilling.report;

import java.time.LocalDate;
import com.mahimabilling.common.AuditService;
import com.mahimabilling.common.Formats;
import com.mahimabilling.invoice.InvoiceStatus;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reports")
public class ReportController {
    public enum Format { xlsx, pdf }

    private final ReportService reports;
    private final ReportExporter exporter;
    private final AuditService audit;

    public ReportController(ReportService reports, ReportExporter exporter, AuditService audit) {
        this.reports = reports; this.exporter = exporter; this.audit = audit;
    }

    @GetMapping("/{type}")
    public ReportTable report(@PathVariable String type,
                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                              @RequestParam(required = false) ReportService.Period period,
                              @RequestParam(required = false) Long customerId,
                              @RequestParam(required = false) InvoiceStatus status) {
        return reports.build(ReportService.Type.of(type), new ReportService.Filter(from, to, period, customerId, status));
    }

    @GetMapping("/{type}/export")
    public ResponseEntity<byte[]> export(@PathVariable String type, @RequestParam Format format,
                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                         @RequestParam(required = false) ReportService.Period period,
                                         @RequestParam(required = false) Long customerId,
                                         @RequestParam(required = false) InvoiceStatus status) {
        ReportService.Type reportType = ReportService.Type.of(type);
        ReportTable table = reports.build(reportType, new ReportService.Filter(from, to, period, customerId, status));
        String label = from == null && to == null ? "Current financial year"
            : "Period: " + (from == null ? "start" : Formats.date(from)) + " to " + (to == null ? "end" : Formats.date(to));
        byte[] body = format == Format.xlsx ? exporter.toXlsx(table, label) : exporter.toPdf(table, label);
        audit.log("REPORT_EXPORTED", "Report", reportType.slug, format.name());
        String fileName = reportType.slug + "-report." + format.name();
        MediaType mediaType = format == Format.xlsx
            ? MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") : MediaType.APPLICATION_PDF;
        return ResponseEntity.ok().contentType(mediaType)
            .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(fileName).build().toString())
            .cacheControl(CacheControl.noStore()).body(body);
    }
}
