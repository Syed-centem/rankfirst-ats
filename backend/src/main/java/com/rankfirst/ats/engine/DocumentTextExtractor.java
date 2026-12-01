package com.rankfirst.ats.engine;

import com.rankfirst.ats.exception.ApiException;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

@Component
public class DocumentTextExtractor {

    public record ExtractedDocument(
            String fileName,
            String extension,
            String rawText,
            boolean hasTablesInDocx,
            int pageCount,
            boolean multiColumnSuspected
    ) {}

    public ExtractedDocument extract(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_FILE", "Uploaded file is empty.");
        }
        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document.txt";
        String lower = fileName.toLowerCase(Locale.ROOT);

        try {
            byte[] bytes = file.getBytes();
            if (lower.endsWith(".pdf")) {
                return extractPdf(fileName, bytes);
            } else if (lower.endsWith(".docx")) {
                return extractDocx(fileName, bytes);
            } else if (lower.endsWith(".txt")) {
                String text = new String(bytes, StandardCharsets.UTF_8);
                return new ExtractedDocument(fileName, "txt", normalizeText(text), false, 1, false);
            } else {
                throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_FILE_TYPE",
                        "Unsupported file format. Please upload a .pdf, .docx, or .txt file.");
            }
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FILE_PARSE_ERROR",
                    "Could not extract text from " + fileName + ": " + ex.getMessage());
        }
    }

    private ExtractedDocument extractPdf(String fileName, byte[] bytes) throws IOException {
        try (PDDocument doc = PDDocument.load(new ByteArrayInputStream(bytes))) {
            int pages = doc.getNumberOfPages();
            PDFTextStripper sortedStripper = new PDFTextStripper();
            sortedStripper.setSortByPosition(true);
            String sortedText = sortedStripper.getText(doc);

            PDFTextStripper rawOrderStripper = new PDFTextStripper();
            rawOrderStripper.setSortByPosition(false);
            String rawOrderText = rawOrderStripper.getText(doc);

            boolean multiCol = detectMultiColumnScramble(sortedText, rawOrderText);
            return new ExtractedDocument(fileName, "pdf", normalizeText(sortedText), false, pages, multiCol);
        }
    }

    private ExtractedDocument extractDocx(String fileName, byte[] bytes) throws IOException {
        try (XWPFDocument docx = new XWPFDocument(new ByteArrayInputStream(bytes));
             XWPFWordExtractor extractor = new XWPFWordExtractor(docx)) {
            boolean hasTables = docx.getTables() != null && !docx.getTables().isEmpty();
            String text = extractor.getText();
            return new ExtractedDocument(fileName, "docx", normalizeText(text), hasTables, 1, hasTables);
        }
    }

    private boolean detectMultiColumnScramble(String sorted, String rawOrder) {
        if (sorted == null || rawOrder == null) return false;
        String[] lines = sorted.split("\\R");
        int wideGapLines = 0;
        for (String line : lines) {
            if (line.contains("     ") && line.trim().length() > 35) {
                wideGapLines++;
            }
        }
        int lenDiff = Math.abs(sorted.replaceAll("\\s+", "").length() - rawOrder.replaceAll("\\s+", "").length());
        return wideGapLines >= 5 || (lines.length > 10 && !sorted.trim().equals(rawOrder.trim()) && lenDiff > 20);
    }

    private String normalizeText(String text) {
        if (text == null) return "";
        return text.replace("\r\n", "\n")
                .replace("\r", "\n")
                .replaceAll("[\\t\\x0B\\f]+", " ")
                .trim();
    }
}
