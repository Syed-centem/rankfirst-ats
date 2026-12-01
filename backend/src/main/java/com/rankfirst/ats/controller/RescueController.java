package com.rankfirst.ats.controller;

import com.rankfirst.ats.dto.EngineDtos;
import com.rankfirst.ats.engine.ResumeRescueParser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/rescue")
@RequiredArgsConstructor
public class RescueController {

    private final ResumeRescueParser rescueParser;

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<EngineDtos.RescueAuditResponse> rescueUploadedResume(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(rescueParser.parseAndAudit(file));
    }

    @PostMapping("/text")
    public ResponseEntity<EngineDtos.RescueAuditResponse> rescueRawText(@RequestBody Map<String, String> body) {
        String text = body.getOrDefault("text", "");
        String fileName = body.getOrDefault("fileName", "pasted-resume.txt");
        return ResponseEntity.ok(rescueParser.auditRawText(fileName, text, false, text.contains("     ")));
    }
}
