package com.rankfirst.ats.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;

@Controller
public class SpaForwardController {

    @RequestMapping({"/r/{slug}"})
    public String forwardPublicResume() {
        return "forward:/index.html";
    }
}
