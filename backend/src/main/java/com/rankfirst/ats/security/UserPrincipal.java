package com.rankfirst.ats.security;

import lombok.Getter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.User;

import java.util.Collection;

@Getter
public class UserPrincipal extends User {
    private final Long id;
    private final boolean emailVerified;
    private final int tokenVersion;

    public UserPrincipal(
            Long id,
            String username,
            String password,
            boolean emailVerified,
            int tokenVersion,
            Collection<? extends GrantedAuthority> authorities) {
        super(username, password, authorities);
        this.id = id;
        this.emailVerified = emailVerified;
        this.tokenVersion = tokenVersion;
    }
}
