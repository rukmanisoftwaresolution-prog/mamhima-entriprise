package com.mahimabilling.report;

import java.util.List;
import java.util.Map;

public record ReportTable(String title, List<Column> columns, List<Map<String, Object>> rows, Map<String, Object> totals) {

    public enum ColumnType { text, number, money, date }

    public record Column(String key, String label, ColumnType type) {}
}
