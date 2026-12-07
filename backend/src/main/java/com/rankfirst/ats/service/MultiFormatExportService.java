package com.rankfirst.ats.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfWriter;
import com.lowagie.text.pdf.draw.LineSeparator;
import com.lowagie.text.pdf.draw.VerticalPositionMark;
import com.rankfirst.ats.dto.ResumeDtos;
import com.rankfirst.ats.entity.ResumeTemplate;
import com.rankfirst.ats.exception.ApiException;
import lombok.RequiredArgsConstructor;
import org.apache.poi.xwpf.usermodel.*;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MultiFormatExportService {

    private final ObjectMapper objectMapper;

    private record LayoutStyle(
            boolean centerHeader,
            String dividerStyle,
            String density,
            boolean titleCaseHeaders
    ) {}

    public byte[] exportPdf(ResumeDtos.TailoredResumeContent content, ResumeTemplate template) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            LayoutStyle style = parseLayout(template);
            float margin = "compact".equals(style.density()) ? 34f : ("spacious".equals(style.density()) ? 48f : 40f);
            com.lowagie.text.Document doc = new com.lowagie.text.Document(PageSize.LETTER, margin, margin, margin - 4f, margin - 4f);
            PdfWriter.getInstance(doc, out);
            doc.open();

            Color accent = parseHexColor(template != null ? template.getAccentColor() : "#1E293B");
            String baseFontName = mapOpenPdfFont(template != null ? template.getFontFamily() : "Helvetica");
            float scale = "compact".equals(style.density()) ? 0.94f : ("spacious".equals(style.density()) ? 1.04f : 1.0f);

            Font nameFont = FontFactory.getFont(baseFontName, 18.5f * scale, Font.BOLD, accent);
            Font headlineFont = FontFactory.getFont(baseFontName, 10f * scale, Font.BOLD, new Color(71, 85, 105));
            Font contactFont = FontFactory.getFont(baseFontName, 8.8f * scale, Font.NORMAL, new Color(51, 65, 85));
            Font sectionFont = FontFactory.getFont(baseFontName, 10f * scale, Font.BOLD, accent);
            Font itemTitleFont = FontFactory.getFont(baseFontName, 9.8f * scale, Font.BOLD, new Color(15, 23, 42));
            Font itemSubFont = FontFactory.getFont(baseFontName, 9.2f * scale, Font.ITALIC, new Color(71, 85, 105));
            Font dateRightFont = FontFactory.getFont(baseFontName, 8.8f * scale, Font.ITALIC, new Color(100, 116, 139));
            Font bodyFont = FontFactory.getFont(baseFontName, 9.4f * scale, Font.NORMAL, new Color(30, 41, 59));

            int headerAlign = style.centerHeader() ? Element.ALIGN_CENTER : Element.ALIGN_LEFT;
            ResumeDtos.PersonalInfo info = content.getPersonalInfo() != null ? content.getPersonalInfo() : new ResumeDtos.PersonalInfo();

            Paragraph namePara = new Paragraph(pdfSafe(safe(info.getFullName(), "Candidate Name")), nameFont);
            namePara.setAlignment(headerAlign);
            namePara.setSpacingAfter(2f);
            doc.add(namePara);

            if (notBlank(info.getHeadline())) {
                Paragraph hl = new Paragraph(pdfSafe(info.getHeadline()), headlineFont);
                hl.setAlignment(headerAlign);
                hl.setSpacingAfter(3f);
                doc.add(hl);
            }

            List<String> contacts = buildContactParts(info);
            if (!contacts.isEmpty()) {
                Paragraph contactPara = new Paragraph(pdfSafe(String.join("  |  ", contacts)), contactFont);
                contactPara.setAlignment(headerAlign);
                contactPara.setSpacingAfter(6f);
                doc.add(contactPara);
            }

            LineSeparator topLine = new LineSeparator(1.4f, 100f, accent, Element.ALIGN_CENTER, -2f);
            doc.add(new Chunk(topLine));

            float sectionBefore = "compact".equals(style.density()) ? 8f : ("spacious".equals(style.density()) ? 14f : 11f);
            float bodyLeading = "compact".equals(style.density()) ? 12.2f : ("spacious".equals(style.density()) ? 14.2f : 13.2f);

            for (String sec : effectiveSectionOrder(content.getSectionOrder())) {
                switch (sec) {
                    case "SUMMARY" -> {
                        if (notBlank(content.getSummaryText())) {
                            addPdfSectionHeader(doc, formatSectionTitle("Professional Summary", style), sectionFont, accent, style, sectionBefore);
                            Paragraph p = new Paragraph(pdfSafe(content.getSummaryText()), bodyFont);
                            p.setLeading(bodyLeading);
                            p.setSpacingAfter(4f);
                            doc.add(p);
                        }
                    }
                    case "TECHNICAL_SKILLS" -> {
                        if (content.getTechnicalSkills() != null && !content.getTechnicalSkills().isEmpty()) {
                            addPdfSectionHeader(doc, formatSectionTitle("Technical Skills", style), sectionFont, accent, style, sectionBefore);
                            for (ResumeDtos.SkillGroup sg : content.getTechnicalSkills()) {
                                Paragraph p = new Paragraph();
                                p.setLeading(bodyLeading);
                                p.setSpacingAfter(2f);
                                p.add(new Chunk(pdfSafe(safe(sg.getCategory(), "Skills") + ": "), itemTitleFont));
                                p.add(new Chunk(pdfSafe(String.join(", ", sg.getSkills())), bodyFont));
                                doc.add(p);
                            }
                        }
                    }
                    case "EXPERIENCE" -> {
                        if (content.getExperience() != null && !content.getExperience().isEmpty()) {
                            addPdfSectionHeader(doc, formatSectionTitle("Professional Experience", style), sectionFont, accent, style, sectionBefore);
                            for (ResumeDtos.ExperienceItem exp : content.getExperience()) {
                                Paragraph head = new Paragraph();
                                head.setSpacingBefore(3f);
                                head.setSpacingAfter(1.5f);
                                head.add(new Chunk(pdfSafe(safe(exp.getTitle(), "Role")), itemTitleFont));
                                head.add(new Chunk(pdfSafe(" -- " + safe(exp.getCompany(), "Company")), itemSubFont));
                                String rightText = joinNonBlank(" | ", exp.getLocation(), formatRange(exp.getStartDate(), exp.isCurrent() ? "Present" : exp.getEndDate()));
                                if (!rightText.isEmpty()) {
                                    head.add(new Chunk(new VerticalPositionMark()));
                                    head.add(new Chunk(pdfSafe(rightText), dateRightFont));
                                }
                                doc.add(head);
                                addPdfBullets(doc, exp.getBullets(), bodyFont, bodyLeading);
                            }
                        }
                    }
                    case "PROJECTS" -> {
                        if (content.getProjects() != null && !content.getProjects().isEmpty()) {
                            addPdfSectionHeader(doc, formatSectionTitle("Projects", style), sectionFont, accent, style, sectionBefore);
                            for (ResumeDtos.ProjectItem proj : content.getProjects()) {
                                Paragraph head = new Paragraph();
                                head.setSpacingBefore(3f);
                                head.setSpacingAfter(1.5f);
                                head.add(new Chunk(pdfSafe(safe(proj.getName(), "Project")), itemTitleFont));
                                if (notBlank(proj.getRoleOrTechStack())) {
                                    head.add(new Chunk(pdfSafe("  |  " + proj.getRoleOrTechStack()), itemSubFont));
                                }
                                if (notBlank(proj.getLink())) {
                                    head.add(new Chunk(pdfSafe("  (" + stripProtocol(proj.getLink()) + ")"), dateRightFont));
                                }
                                if (notBlank(proj.getDuration())) {
                                    head.add(new Chunk(new VerticalPositionMark()));
                                    head.add(new Chunk(pdfSafe(proj.getDuration()), dateRightFont));
                                }
                                doc.add(head);
                                addPdfBullets(doc, proj.getBullets(), bodyFont, bodyLeading);
                            }
                        }
                    }
                    case "EDUCATION" -> {
                        if (content.getEducation() != null && !content.getEducation().isEmpty()) {
                            addPdfSectionHeader(doc, formatSectionTitle("Education", style), sectionFont, accent, style, sectionBefore);
                            for (ResumeDtos.EducationItem ed : content.getEducation()) {
                                Paragraph p = new Paragraph();
                                p.setSpacingBefore(2f);
                                p.setSpacingAfter(2f);
                                p.add(new Chunk(pdfSafe(safe(ed.getDegree(), "Degree")
                                        + (notBlank(ed.getFieldOfStudy()) ? " in " + ed.getFieldOfStudy() : "")), itemTitleFont));
                                p.add(new Chunk(pdfSafe(" -- " + safe(ed.getInstitution(), "Institution")), bodyFont));
                                String rightMeta = joinNonBlank(" | ", formatRange(ed.getStartDate(), ed.getEndDate()), ed.getGpaOrScore());
                                if (!rightMeta.isEmpty()) {
                                    p.add(new Chunk(new VerticalPositionMark()));
                                    p.add(new Chunk(pdfSafe(rightMeta), dateRightFont));
                                }
                                doc.add(p);
                            }
                        }
                    }
                    case "CERTIFICATIONS" -> {
                        if (content.getCertifications() != null && !content.getCertifications().isEmpty()) {
                            addPdfSectionHeader(doc, formatSectionTitle("Certifications", style), sectionFont, accent, style, sectionBefore);
                            for (ResumeDtos.CertificationItem c : content.getCertifications()) {
                                Paragraph p = new Paragraph(pdfSafe("\u2022  " + safe(c.getName(), "Certification")
                                        + (notBlank(c.getIssuer()) ? " -- " + c.getIssuer() : "")
                                        + (notBlank(c.getDate()) ? " (" + c.getDate() + ")" : "")), bodyFont);
                                p.setIndentationLeft(10f);
                                p.setLeading(bodyLeading);
                                p.setSpacingAfter(1.5f);
                                doc.add(p);
                            }
                        }
                    }
                    case "ACHIEVEMENTS" -> {
                        if (content.getAchievements() != null && !content.getAchievements().isEmpty()) {
                            addPdfSectionHeader(doc, formatSectionTitle("Achievements", style), sectionFont, accent, style, sectionBefore);
                            addPdfBullets(doc, content.getAchievements(), bodyFont, bodyLeading);
                        }
                    }
                    case "LANGUAGES" -> {
                        if (content.getLanguages() != null && !content.getLanguages().isEmpty()) {
                            addPdfSectionHeader(doc, formatSectionTitle("Languages", style), sectionFont, accent, style, sectionBefore);
                            Paragraph p = new Paragraph(pdfSafe(String.join("  |  ", content.getLanguages())), bodyFont);
                            p.setLeading(bodyLeading);
                            doc.add(p);
                        }
                    }
                }
            }

            doc.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "PDF_EXPORT_FAILED", "Failed to generate PDF: " + ex.getMessage());
        }
    }

    public byte[] exportDocx(ResumeDtos.TailoredResumeContent content, ResumeTemplate template) {
        try (XWPFDocument doc = new XWPFDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            LayoutStyle style = parseLayout(template);
            setDocxPageMargins(doc, style.density());

            String fontFamily = template != null ? mapDocxFont(template.getFontFamily()) : "Calibri";
            String accentHex = (template != null && template.getAccentColor() != null)
                    ? template.getAccentColor().replace("#", "") : "1E293B";

            ParagraphAlignment headerAlign = style.centerHeader() ? ParagraphAlignment.CENTER : ParagraphAlignment.LEFT;
            int rightTabTwips = "compact".equals(style.density()) ? 10440 : ("spacious".equals(style.density()) ? 9360 : 10080);

            ResumeDtos.PersonalInfo info = content.getPersonalInfo() != null ? content.getPersonalInfo() : new ResumeDtos.PersonalInfo();

            XWPFParagraph nameP = doc.createParagraph();
            nameP.setAlignment(headerAlign);
            nameP.setSpacingAfter(30);
            XWPFRun nameRun = nameP.createRun();
            nameRun.setText(safe(info.getFullName(), "Candidate Name"));
            nameRun.setBold(true);
            nameRun.setFontSize(18);
            nameRun.setFontFamily(fontFamily);
            nameRun.setColor(accentHex);

            if (notBlank(info.getHeadline())) {
                XWPFParagraph hlP = doc.createParagraph();
                hlP.setAlignment(headerAlign);
                hlP.setSpacingAfter(40);
                XWPFRun hlRun = hlP.createRun();
                hlRun.setText(info.getHeadline());
                hlRun.setBold(true);
                hlRun.setFontSize(10);
                hlRun.setFontFamily(fontFamily);
                hlRun.setColor("475569");
            }

            List<String> contacts = buildContactParts(info);
            if (!contacts.isEmpty()) {
                XWPFParagraph cP = doc.createParagraph();
                cP.setAlignment(headerAlign);
                cP.setSpacingAfter(100);
                cP.setBorderBottom(Borders.SINGLE);
                XWPFRun cRun = cP.createRun();
                cRun.setText(String.join("  |  ", contacts));
                cRun.setFontSize(9);
                cRun.setFontFamily(fontFamily);
                cRun.setColor("334155");
            }

            for (String sec : effectiveSectionOrder(content.getSectionOrder())) {
                switch (sec) {
                    case "SUMMARY" -> {
                        if (notBlank(content.getSummaryText())) {
                            addDocxHeading(doc, formatSectionTitle("Professional Summary", style), fontFamily, accentHex, style);
                            addDocxBody(doc, content.getSummaryText(), fontFamily, false, false);
                        }
                    }
                    case "TECHNICAL_SKILLS" -> {
                        if (content.getTechnicalSkills() != null && !content.getTechnicalSkills().isEmpty()) {
                            addDocxHeading(doc, formatSectionTitle("Technical Skills", style), fontFamily, accentHex, style);
                            for (ResumeDtos.SkillGroup sg : content.getTechnicalSkills()) {
                                XWPFParagraph p = doc.createParagraph();
                                p.setSpacingAfter(30);
                                XWPFRun r1 = p.createRun();
                                r1.setText(safe(sg.getCategory(), "Skills") + ": ");
                                r1.setBold(true);
                                r1.setFontSize(9.5);
                                r1.setFontFamily(fontFamily);
                                r1.setColor("0F172A");
                                XWPFRun r2 = p.createRun();
                                r2.setText(String.join(", ", sg.getSkills()));
                                r2.setFontSize(9.5);
                                r2.setFontFamily(fontFamily);
                                r2.setColor("334155");
                            }
                        }
                    }
                    case "EXPERIENCE" -> {
                        if (content.getExperience() != null && !content.getExperience().isEmpty()) {
                            addDocxHeading(doc, formatSectionTitle("Professional Experience", style), fontFamily, accentHex, style);
                            for (ResumeDtos.ExperienceItem exp : content.getExperience()) {
                                String right = joinNonBlank(" | ", exp.getLocation(), formatRange(exp.getStartDate(), exp.isCurrent() ? "Present" : exp.getEndDate()));
                                addDocxSplitHeader(doc, safe(exp.getTitle(), "Role"), " — " + safe(exp.getCompany(), "Company"), right, fontFamily, rightTabTwips);
                                if (exp.getBullets() != null) {
                                    for (String b : exp.getBullets()) {
                                        addDocxBody(doc, "•  " + b, fontFamily, false, true);
                                    }
                                }
                            }
                        }
                    }
                    case "PROJECTS" -> {
                        if (content.getProjects() != null && !content.getProjects().isEmpty()) {
                            addDocxHeading(doc, formatSectionTitle("Projects", style), fontFamily, accentHex, style);
                            for (ResumeDtos.ProjectItem proj : content.getProjects()) {
                                String sub = (notBlank(proj.getRoleOrTechStack()) ? "  |  " + proj.getRoleOrTechStack() : "")
                                        + (notBlank(proj.getLink()) ? "  (" + stripProtocol(proj.getLink()) + ")" : "");
                                addDocxSplitHeader(doc, safe(proj.getName(), "Project"), sub, safe(proj.getDuration(), ""), fontFamily, rightTabTwips);
                                if (proj.getBullets() != null) {
                                    for (String b : proj.getBullets()) {
                                        addDocxBody(doc, "•  " + b, fontFamily, false, true);
                                    }
                                }
                            }
                        }
                    }
                    case "EDUCATION" -> {
                        if (content.getEducation() != null && !content.getEducation().isEmpty()) {
                            addDocxHeading(doc, formatSectionTitle("Education", style), fontFamily, accentHex, style);
                            for (ResumeDtos.EducationItem ed : content.getEducation()) {
                                String leftTitle = safe(ed.getDegree(), "Degree")
                                        + (notBlank(ed.getFieldOfStudy()) ? " in " + ed.getFieldOfStudy() : "");
                                String leftSub = " — " + safe(ed.getInstitution(), "Institution");
                                String right = joinNonBlank(" | ", formatRange(ed.getStartDate(), ed.getEndDate()), ed.getGpaOrScore());
                                addDocxSplitHeader(doc, leftTitle, leftSub, right, fontFamily, rightTabTwips);
                            }
                        }
                    }
                    case "CERTIFICATIONS" -> {
                        if (content.getCertifications() != null && !content.getCertifications().isEmpty()) {
                            addDocxHeading(doc, formatSectionTitle("Certifications", style), fontFamily, accentHex, style);
                            for (ResumeDtos.CertificationItem c : content.getCertifications()) {
                                addDocxBody(doc, "•  " + safe(c.getName(), "Certification")
                                        + (notBlank(c.getIssuer()) ? " — " + c.getIssuer() : "")
                                        + (notBlank(c.getDate()) ? " (" + c.getDate() + ")" : ""), fontFamily, false, true);
                            }
                        }
                    }
                    case "ACHIEVEMENTS" -> {
                        if (content.getAchievements() != null && !content.getAchievements().isEmpty()) {
                            addDocxHeading(doc, formatSectionTitle("Achievements", style), fontFamily, accentHex, style);
                            for (String a : content.getAchievements()) {
                                addDocxBody(doc, "•  " + a, fontFamily, false, true);
                            }
                        }
                    }
                    case "LANGUAGES" -> {
                        if (content.getLanguages() != null && !content.getLanguages().isEmpty()) {
                            addDocxHeading(doc, formatSectionTitle("Languages", style), fontFamily, accentHex, style);
                            addDocxBody(doc, String.join("  |  ", content.getLanguages()), fontFamily, false, false);
                        }
                    }
                }
            }

            doc.write(out);
            return out.toByteArray();
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "DOCX_EXPORT_FAILED", "Failed to generate DOCX: " + ex.getMessage());
        }
    }

    public byte[] exportPlainText(ResumeDtos.TailoredResumeContent content) {
        StringBuilder sb = new StringBuilder();
        ResumeDtos.PersonalInfo info = content.getPersonalInfo() != null ? content.getPersonalInfo() : new ResumeDtos.PersonalInfo();
        sb.append(safe(info.getFullName(), "Candidate Name").toUpperCase(Locale.ROOT)).append("\n");
        if (notBlank(info.getHeadline())) sb.append(info.getHeadline()).append("\n");
        List<String> contacts = buildContactParts(info);
        if (!contacts.isEmpty()) sb.append(String.join(" | ", contacts)).append("\n");
        sb.append("======================================================================\n\n");

        for (String sec : effectiveSectionOrder(content.getSectionOrder())) {
            switch (sec) {
                case "SUMMARY" -> {
                    if (notBlank(content.getSummaryText())) {
                        sb.append("PROFESSIONAL SUMMARY\n--------------------\n")
                                .append(content.getSummaryText()).append("\n\n");
                    }
                }
                case "TECHNICAL_SKILLS" -> {
                    if (content.getTechnicalSkills() != null && !content.getTechnicalSkills().isEmpty()) {
                        sb.append("TECHNICAL SKILLS\n----------------\n");
                        for (ResumeDtos.SkillGroup sg : content.getTechnicalSkills()) {
                            sb.append(sg.getCategory()).append(": ").append(String.join(", ", sg.getSkills())).append("\n");
                        }
                        sb.append("\n");
                    }
                }
                case "EXPERIENCE" -> {
                    if (content.getExperience() != null && !content.getExperience().isEmpty()) {
                        sb.append("PROFESSIONAL EXPERIENCE\n-----------------------\n");
                        for (ResumeDtos.ExperienceItem exp : content.getExperience()) {
                            sb.append(exp.getTitle()).append(" | ").append(exp.getCompany())
                                    .append(" (").append(formatRange(exp.getStartDate(), exp.isCurrent() ? "Present" : exp.getEndDate())).append(")\n");
                            if (exp.getBullets() != null) {
                                exp.getBullets().forEach(b -> sb.append(" * ").append(b).append("\n"));
                            }
                            sb.append("\n");
                        }
                    }
                }
                case "PROJECTS" -> {
                    if (content.getProjects() != null && !content.getProjects().isEmpty()) {
                        sb.append("PROJECTS\n--------\n");
                        for (ResumeDtos.ProjectItem proj : content.getProjects()) {
                            sb.append(proj.getName());
                            if (notBlank(proj.getRoleOrTechStack())) sb.append(" | ").append(proj.getRoleOrTechStack());
                            sb.append("\n");
                            if (proj.getBullets() != null) {
                                proj.getBullets().forEach(b -> sb.append(" * ").append(b).append("\n"));
                            }
                            sb.append("\n");
                        }
                    }
                }
                case "EDUCATION" -> {
                    if (content.getEducation() != null && !content.getEducation().isEmpty()) {
                        sb.append("EDUCATION\n---------\n");
                        for (ResumeDtos.EducationItem ed : content.getEducation()) {
                            sb.append(ed.getDegree()).append(" - ").append(ed.getInstitution());
                            if (notBlank(ed.getEndDate())) sb.append(" (").append(ed.getEndDate()).append(")");
                            if (notBlank(ed.getGpaOrScore())) sb.append(" | ").append(ed.getGpaOrScore());
                            sb.append("\n");
                        }
                        sb.append("\n");
                    }
                }
                case "CERTIFICATIONS" -> {
                    if (content.getCertifications() != null && !content.getCertifications().isEmpty()) {
                        sb.append("CERTIFICATIONS\n--------------\n");
                        content.getCertifications().forEach(c -> sb.append(" * ").append(c.getName())
                                .append(notBlank(c.getIssuer()) ? " - " + c.getIssuer() : "").append("\n"));
                        sb.append("\n");
                    }
                }
                case "ACHIEVEMENTS" -> {
                    if (content.getAchievements() != null && !content.getAchievements().isEmpty()) {
                        sb.append("ACHIEVEMENTS\n------------\n");
                        content.getAchievements().forEach(a -> sb.append(" * ").append(a).append("\n"));
                        sb.append("\n");
                    }
                }
                case "LANGUAGES" -> {
                    if (content.getLanguages() != null && !content.getLanguages().isEmpty()) {
                        sb.append("LANGUAGES\n---------\n")
                                .append(String.join(" | ", content.getLanguages())).append("\n\n");
                    }
                }
            }
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    public byte[] exportLatex(ResumeDtos.TailoredResumeContent content) {
        ResumeDtos.PersonalInfo info = content.getPersonalInfo() != null ? content.getPersonalInfo() : new ResumeDtos.PersonalInfo();
        StringBuilder tex = new StringBuilder();
        tex.append("\\documentclass[letterpaper,10.5pt]{article}\n")
                .append("\\usepackage[left=0.55in,top=0.5in,right=0.55in,bottom=0.5in]{geometry}\n")
                .append("\\usepackage{enumitem}\n")
                .append("\\usepackage[hidelinks]{hyperref}\n")
                .append("\\usepackage{titlesec}\n")
                .append("\\titleformat{\\section}{\\large\\bfseries\\uppercase}{}{0em}{}[\\titlerule]\n")
                .append("\\begin{document}\n")
                .append("\\begin{center}\n")
                .append("  {\\Huge \\textbf{").append(escapeTex(safe(info.getFullName(), "Candidate Name"))).append("}} \\\\[4pt]\n");
        if (notBlank(info.getHeadline())) {
            tex.append("  {\\large ").append(escapeTex(info.getHeadline())).append("} \\\\[4pt]\n");
        }
        tex.append("  \\small ").append(escapeTex(String.join(" $\\mid$ ", buildContactParts(info)))).append("\n")
                .append("\\end{center}\n\n");

        for (String sec : effectiveSectionOrder(content.getSectionOrder())) {
            switch (sec) {
                case "SUMMARY" -> {
                    if (notBlank(content.getSummaryText())) {
                        tex.append("\\section*{Professional Summary}\n")
                                .append(escapeTex(content.getSummaryText())).append("\n\n");
                    }
                }
                case "TECHNICAL_SKILLS" -> {
                    if (content.getTechnicalSkills() != null && !content.getTechnicalSkills().isEmpty()) {
                        tex.append("\\section*{Technical Skills}\n\\begin{itemize}[leftmargin=*,noitemsep]\n");
                        for (ResumeDtos.SkillGroup sg : content.getTechnicalSkills()) {
                            tex.append("  \\item \\textbf{").append(escapeTex(sg.getCategory())).append(":} ")
                                    .append(escapeTex(String.join(", ", sg.getSkills()))).append("\n");
                        }
                        tex.append("\\end{itemize}\n\n");
                    }
                }
                case "EXPERIENCE" -> {
                    if (content.getExperience() != null && !content.getExperience().isEmpty()) {
                        tex.append("\\section*{Experience}\n");
                        for (ResumeDtos.ExperienceItem exp : content.getExperience()) {
                            tex.append("\\textbf{").append(escapeTex(exp.getTitle())).append("} --- ")
                                    .append(escapeTex(exp.getCompany())).append(" \\hfill \\textit{")
                                    .append(escapeTex(formatRange(exp.getStartDate(), exp.isCurrent() ? "Present" : exp.getEndDate()))).append("}\n");
                            if (exp.getBullets() != null && !exp.getBullets().isEmpty()) {
                                tex.append("\\begin{itemize}[leftmargin=1.5em,noitemsep]\n");
                                exp.getBullets().forEach(b -> tex.append("  \\item ").append(escapeTex(b)).append("\n"));
                                tex.append("\\end{itemize}\n");
                            }
                        }
                        tex.append("\n");
                    }
                }
                case "PROJECTS" -> {
                    if (content.getProjects() != null && !content.getProjects().isEmpty()) {
                        tex.append("\\section*{Projects}\n");
                        for (ResumeDtos.ProjectItem proj : content.getProjects()) {
                            tex.append("\\textbf{").append(escapeTex(proj.getName())).append("}");
                            if (notBlank(proj.getRoleOrTechStack())) {
                                tex.append(" $\\mid$ \\textit{").append(escapeTex(proj.getRoleOrTechStack())).append("}");
                            }
                            tex.append("\n");
                            if (proj.getBullets() != null && !proj.getBullets().isEmpty()) {
                                tex.append("\\begin{itemize}[leftmargin=1.5em,noitemsep]\n");
                                proj.getBullets().forEach(b -> tex.append("  \\item ").append(escapeTex(b)).append("\n"));
                                tex.append("\\end{itemize}\n");
                            }
                        }
                        tex.append("\n");
                    }
                }
                case "EDUCATION" -> {
                    if (content.getEducation() != null && !content.getEducation().isEmpty()) {
                        tex.append("\\section*{Education}\n\\begin{itemize}[leftmargin=*,noitemsep]\n");
                        for (ResumeDtos.EducationItem ed : content.getEducation()) {
                            tex.append("  \\item \\textbf{").append(escapeTex(ed.getInstitution())).append("} --- ")
                                    .append(escapeTex(ed.getDegree())).append(" ")
                                    .append(escapeTex(ed.getEndDate())).append("\n");
                        }
                        tex.append("\\end{itemize}\n\n");
                    }
                }
                case "CERTIFICATIONS" -> {
                    if (content.getCertifications() != null && !content.getCertifications().isEmpty()) {
                        tex.append("\\section*{Certifications}\n\\begin{itemize}[leftmargin=*,noitemsep]\n");
                        for (ResumeDtos.CertificationItem c : content.getCertifications()) {
                            tex.append("  \\item ").append(escapeTex(c.getName())).append("\n");
                        }
                        tex.append("\\end{itemize}\n\n");
                    }
                }
                case "ACHIEVEMENTS" -> {
                    if (content.getAchievements() != null && !content.getAchievements().isEmpty()) {
                        tex.append("\\section*{Achievements}\n\\begin{itemize}[leftmargin=*,noitemsep]\n");
                        for (String a : content.getAchievements()) {
                            tex.append("  \\item ").append(escapeTex(a)).append("\n");
                        }
                        tex.append("\\end{itemize}\n\n");
                    }
                }
                case "LANGUAGES" -> {
                    if (content.getLanguages() != null && !content.getLanguages().isEmpty()) {
                        tex.append("\\section*{Languages}\n")
                                .append(escapeTex(String.join(" $\\mid$ ", content.getLanguages()))).append("\n\n");
                    }
                }
            }
        }
        tex.append("\\end{document}\n");
        return tex.toString().getBytes(StandardCharsets.UTF_8);
    }

    public byte[] exportJsonResume(ResumeDtos.TailoredResumeContent content) {
        try {
            ResumeDtos.PersonalInfo info = content.getPersonalInfo() != null ? content.getPersonalInfo() : new ResumeDtos.PersonalInfo();
            Map<String, Object> root = new LinkedHashMap<>();
            root.put("$schema", "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json");

            Map<String, Object> basics = new LinkedHashMap<>();
            basics.put("name", info.getFullName());
            basics.put("label", info.getHeadline());
            basics.put("email", info.getEmail());
            basics.put("phone", info.getPhone());
            basics.put("url", info.getPortfolioUrl());
            basics.put("summary", content.getSummaryText());
            basics.put("location", Map.of("address", safe(info.getLocation(), "")));
            List<Map<String, String>> profiles = new ArrayList<>();
            if (notBlank(info.getLinkedinUrl())) profiles.add(Map.of("network", "LinkedIn", "url", info.getLinkedinUrl()));
            if (notBlank(info.getGithubUrl())) profiles.add(Map.of("network", "GitHub", "url", info.getGithubUrl()));
            basics.put("profiles", profiles);
            root.put("basics", basics);

            root.put("work", content.getExperience() != null ? content.getExperience().stream().map(e -> Map.of(
                    "name", safe(e.getCompany(), ""),
                    "position", safe(e.getTitle(), ""),
                    "startDate", safe(e.getStartDate(), ""),
                    "endDate", e.isCurrent() ? "Present" : safe(e.getEndDate(), ""),
                    "highlights", e.getBullets() != null ? e.getBullets() : List.of()
            )).toList() : List.of());

            root.put("projects", content.getProjects() != null ? content.getProjects().stream().map(p -> Map.of(
                    "name", safe(p.getName(), ""),
                    "description", safe(p.getRoleOrTechStack(), ""),
                    "highlights", p.getBullets() != null ? p.getBullets() : List.of(),
                    "url", safe(p.getLink(), "")
            )).toList() : List.of());

            root.put("education", content.getEducation() != null ? content.getEducation().stream().map(ed -> Map.of(
                    "institution", safe(ed.getInstitution(), ""),
                    "area", safe(ed.getFieldOfStudy(), ""),
                    "studyType", safe(ed.getDegree(), ""),
                    "endDate", safe(ed.getEndDate(), ""),
                    "score", safe(ed.getGpaOrScore(), "")
            )).toList() : List.of());

            root.put("skills", content.getTechnicalSkills() != null ? content.getTechnicalSkills().stream().map(sg -> Map.of(
                    "name", safe(sg.getCategory(), "Skills"),
                    "keywords", sg.getSkills() != null ? sg.getSkills() : List.of()
            )).toList() : List.of());

            root.put("certificates", content.getCertifications() != null ? content.getCertifications().stream().map(c -> Map.of(
                    "name", safe(c.getName(), ""),
                    "issuer", safe(c.getIssuer(), ""),
                    "date", safe(c.getDate(), "")
            )).toList() : List.of());

            root.put("languages", content.getLanguages() != null ? content.getLanguages().stream().map(l -> Map.of(
                    "language", safe(l, ""),
                    "fluency", "Professional"
            )).toList() : List.of());

            return objectMapper.writerWithDefaultPrettyPrinter().writeValueAsBytes(root);
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "JSON_EXPORT_FAILED", "Failed to generate JSON Resume: " + ex.getMessage());
        }
    }

    private LayoutStyle parseLayout(ResumeTemplate template) {
        boolean center = false;
        String divider = "solid";
        String density = "balanced";
        boolean titleCase = false;
        if (template != null && notBlank(template.getLayoutConfigJson())) {
            try {
                JsonNode node = objectMapper.readTree(template.getLayoutConfigJson());
                center = "center".equalsIgnoreCase(node.path("headerAlign").asText("left"));
                divider = node.path("dividerStyle").asText("solid");
                density = node.path("density").asText("balanced");
                titleCase = "title".equalsIgnoreCase(node.path("sectionHeaderCase").asText("upper"));
            } catch (Exception ignored) {}
        }
        return new LayoutStyle(center, divider, density, titleCase);
    }

    private String formatSectionTitle(String title, LayoutStyle style) {
        return style.titleCaseHeaders() ? title : title.toUpperCase(Locale.ROOT);
    }

    private void addPdfSectionHeader(com.lowagie.text.Document doc, String title, Font font, Color accent, LayoutStyle style, float spacingBefore) throws DocumentException {
        Paragraph header = new Paragraph(pdfSafe(title), font);
        header.setSpacingBefore(spacingBefore);
        header.setSpacingAfter(2f);
        doc.add(header);

        Color lineColor = "subtle".equals(style.dividerStyle()) ? new Color(203, 213, 225) : accent;
        float lineWidth = "double".equals(style.dividerStyle()) ? 1.5f : ("solid".equals(style.dividerStyle()) ? 1.1f : 0.75f);
        LineSeparator line = new LineSeparator(lineWidth, 100f, lineColor, Element.ALIGN_CENTER, -1.5f);
        doc.add(new Chunk(line));
    }

    private void addPdfBullets(com.lowagie.text.Document doc, List<String> bullets, Font bodyFont, float leading) throws DocumentException {
        if (bullets == null) return;
        for (String b : bullets) {
            Paragraph p = new Paragraph(pdfSafe("\u2022  " + b), bodyFont);
            p.setIndentationLeft(10f);
            p.setFirstLineIndent(-7f);
            p.setLeading(leading);
            p.setSpacingAfter(1.5f);
            doc.add(p);
        }
    }

    private void setDocxPageMargins(XWPFDocument doc, String density) {
        long twips = "compact".equals(density) ? 680L : ("spacious".equals(density) ? 1000L : 792L); // ~0.47in, 0.7in, 0.55in
        CTSectPr sectPr = doc.getDocument().getBody().isSetSectPr()
                ? doc.getDocument().getBody().getSectPr()
                : doc.getDocument().getBody().addNewSectPr();
        CTPageMar pageMar = sectPr.isSetPgMar() ? sectPr.getPgMar() : sectPr.addNewPgMar();
        pageMar.setLeft(BigInteger.valueOf(twips));
        pageMar.setRight(BigInteger.valueOf(twips));
        pageMar.setTop(BigInteger.valueOf(twips - 80L));
        pageMar.setBottom(BigInteger.valueOf(twips - 80L));
    }

    private void addDocxHeading(XWPFDocument doc, String title, String fontFamily, String colorHex, LayoutStyle style) {
        XWPFParagraph p = doc.createParagraph();
        p.setSpacingBefore("compact".equals(style.density()) ? 110 : 150);
        p.setSpacingAfter(50);
        Borders border = switch (style.dividerStyle()) {
            case "double" -> Borders.DOUBLE;
            case "dashed" -> Borders.DASHED;
            default -> Borders.SINGLE;
        };
        p.setBorderBottom(border);
        XWPFRun r = p.createRun();
        r.setText(title);
        r.setBold(true);
        r.setFontSize(10.5);
        r.setFontFamily(fontFamily);
        r.setColor(colorHex);
    }

    private void addDocxSplitHeader(XWPFDocument doc, String boldLeft, String subLeft, String rightText, String fontFamily, int rightTabTwips) {
        XWPFParagraph p = doc.createParagraph();
        p.setSpacingBefore(60);
        p.setSpacingAfter(25);
        if (notBlank(rightText)) {
            CTPPr ppr = p.getCTP().isSetPPr() ? p.getCTP().getPPr() : p.getCTP().addNewPPr();
            CTTabs tabs = ppr.isSetTabs() ? ppr.getTabs() : ppr.addNewTabs();
            CTTabStop tab = tabs.addNewTab();
            tab.setVal(STTabJc.RIGHT);
            tab.setPos(BigInteger.valueOf(rightTabTwips));
        }

        XWPFRun r1 = p.createRun();
        r1.setText(boldLeft);
        r1.setBold(true);
        r1.setFontSize(10);
        r1.setFontFamily(fontFamily);
        r1.setColor("0F172A");

        if (notBlank(subLeft)) {
            XWPFRun r2 = p.createRun();
            r2.setText(subLeft);
            r2.setItalic(true);
            r2.setFontSize(9.5);
            r2.setFontFamily(fontFamily);
            r2.setColor("475569");
        }

        if (notBlank(rightText)) {
            XWPFRun rTab = p.createRun();
            rTab.addTab();
            XWPFRun rDate = p.createRun();
            rDate.setText(rightText);
            rDate.setItalic(true);
            rDate.setFontSize(9);
            rDate.setFontFamily(fontFamily);
            rDate.setColor("64748B");
        }
    }

    private void addDocxBody(XWPFDocument doc, String text, String fontFamily, boolean bold, boolean indentBullet) {
        XWPFParagraph p = doc.createParagraph();
        p.setSpacingAfter(30);
        if (indentBullet) {
            p.setIndentationLeft(220);
            p.setIndentationHanging(140);
        }
        XWPFRun r = p.createRun();
        r.setText(text);
        r.setBold(bold);
        r.setFontSize(9.5);
        r.setFontFamily(fontFamily);
        r.setColor("1E293B");
    }

    private List<String> effectiveSectionOrder(List<String> order) {
        if (order != null && !order.isEmpty()) return order;
        return List.of("SUMMARY", "TECHNICAL_SKILLS", "EXPERIENCE", "PROJECTS", "EDUCATION", "CERTIFICATIONS", "ACHIEVEMENTS", "LANGUAGES");
    }

    private List<String> buildContactParts(ResumeDtos.PersonalInfo info) {
        List<String> parts = new ArrayList<>();
        if (notBlank(info.getEmail())) parts.add(info.getEmail());
        if (notBlank(info.getPhone())) parts.add(info.getPhone());
        if (notBlank(info.getLocation())) parts.add(info.getLocation());
        if (notBlank(info.getLinkedinUrl())) parts.add(stripProtocol(info.getLinkedinUrl()));
        if (notBlank(info.getGithubUrl())) parts.add(stripProtocol(info.getGithubUrl()));
        if (notBlank(info.getLeetcodeUrl())) parts.add(stripProtocol(info.getLeetcodeUrl()));
        if (notBlank(info.getPortfolioUrl())) parts.add(stripProtocol(info.getPortfolioUrl()));
        return parts;
    }

    private String stripProtocol(String url) {
        return url == null ? "" : url.replaceFirst("^https?://(www\\.)?", "");
    }

    private String pdfSafe(String s) {
        if (s == null) return "";
        return s.replace("₹", "Rs.")
                .replace("→", "->")
                .replace("—", "--")
                .replace("–", "-")
                .replace("“", "\"")
                .replace("”", "\"")
                .replace("’", "'");
    }

    private Color parseHexColor(String hex) {
        try {
            return Color.decode(hex != null && hex.startsWith("#") ? hex : "#1E293B");
        } catch (Exception e) {
            return new Color(30, 41, 59);
        }
    }

    private String mapOpenPdfFont(String family) {
        if (family == null) return FontFactory.HELVETICA;
        String lower = family.toLowerCase(Locale.ROOT);
        if (lower.contains("merriweather") || lower.contains("lora") || lower.contains("georgia") || lower.contains("times")) {
            return FontFactory.TIMES_ROMAN;
        }
        return FontFactory.HELVETICA;
    }

    private String mapDocxFont(String family) {
        if (family == null) return "Calibri";
        String lower = family.toLowerCase(Locale.ROOT);
        if (lower.contains("merriweather") || lower.contains("lora") || lower.contains("georgia")) return "Georgia";
        if (lower.contains("times")) return "Times New Roman";
        return "Calibri";
    }

    private String escapeTex(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\textbackslash{}")
                .replace("&", "\\&")
                .replace("%", "\\%")
                .replace("$", "\\$")
                .replace("#", "\\#")
                .replace("_", "\\_")
                .replace("{", "\\{")
                .replace("}", "\\}");
    }

    private String formatRange(String start, String end) {
        if (notBlank(start) && notBlank(end)) return start + " - " + end;
        if (notBlank(end)) return end;
        return notBlank(start) ? start : "";
    }

    private String joinNonBlank(String sep, String a, String b) {
        List<String> list = new ArrayList<>();
        if (notBlank(a)) list.add(a);
        if (notBlank(b)) list.add(b);
        return String.join(sep, list);
    }

    private boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }

    private String safe(String s, String fallback) {
        return notBlank(s) ? s.trim() : fallback;
    }
}
