package com.rankfirst.ats.security;

import org.springframework.stereotype.Component;

import java.util.regex.Pattern;

@Component
public class InputSanitizer {

    private static final Pattern SCRIPT_TAGS = Pattern.compile("<\\s*/?\\s*script[^>]*>", Pattern.CASE_INSENSITIVE);
    private static final Pattern HTML_TAGS = Pattern.compile("<[^>]{1,200}>");
    private static final Pattern JS_PROTO = Pattern.compile("(?i)javascript\\s*:");
    private static final Pattern EVENT_HANDLERS = Pattern.compile("(?i)on\\w+\\s*=");

    public String cleanText(String input) {
        if (input == null) return "";
        String cleaned = SCRIPT_TAGS.matcher(input).replaceAll("");
        cleaned = HTML_TAGS.matcher(cleaned).replaceAll("");
        cleaned = JS_PROTO.matcher(cleaned).replaceAll("");
        cleaned = EVENT_HANDLERS.matcher(cleaned).replaceAll("");
        return cleaned.trim();
    }

    public String cleanUrl(String url) {
        if (url == null) return "";
        String trimmed = url.trim();
        if (trimmed.isEmpty()) return "";
        if (JS_PROTO.matcher(trimmed).find() || trimmed.toLowerCase().startsWith("data:")) {
            return "";
        }
        return trimmed;
    }
}
