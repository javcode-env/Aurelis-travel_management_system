package com.aurelis.travel.security;

import com.aurelis.travel.entity.AppUser;
import com.aurelis.travel.entity.Role;
import com.aurelis.travel.entity.UserRole;
import com.aurelis.travel.repository.AppUserRepository;
import com.aurelis.travel.repository.UserRoleRepository;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DatabaseUserDetailsServiceTest {
    @Test
    void normalizesEmailAndMapsDatabaseRoleCodesToAuthorities() {
        AppUserRepository users = mock(AppUserRepository.class);
        UserRoleRepository links = mock(UserRoleRepository.class);
        AppUser user = mock(AppUser.class);
        Role role = mock(Role.class);
        UserRole link = mock(UserRole.class);
        when(users.findByEmail("worker@example.test")).thenReturn(Optional.of(user));
        when(user.getActive()).thenReturn(true);
        when(user.getId()).thenReturn(44L);
        when(user.getPasswordHash()).thenReturn("bcrypt-hash");
        when(link.getRole()).thenReturn(role);
        when(role.getCode()).thenReturn("FINANCE");
        when(links.findById_UserId(eq(44L), any())).thenReturn(new PageImpl<>(List.of(link)));

        var details = new DatabaseUserDetailsService(users, links).loadUserByUsername(" Worker@Example.Test ");

        assertEquals("worker@example.test", details.getUsername());
        assertEquals("bcrypt-hash", details.getPassword());
        assertTrue(details.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_FINANCE")));
        verify(users).findByEmail("worker@example.test");
    }

    @Test
    void rejectsInactiveAccountBeforeLoadingRoles() {
        AppUserRepository users = mock(AppUserRepository.class);
        UserRoleRepository links = mock(UserRoleRepository.class);
        AppUser user = mock(AppUser.class);
        when(users.findByEmail("inactive@example.test")).thenReturn(Optional.of(user));
        when(user.getActive()).thenReturn(false);

        assertThrows(DisabledException.class, () -> new DatabaseUserDetailsService(users, links)
                .loadUserByUsername("inactive@example.test"));
        verifyNoInteractions(links);
    }

    @Test
    void rejectsUnknownAccountWithStandardUserNotFoundFailure() {
        AppUserRepository users = mock(AppUserRepository.class);
        when(users.findByEmail("missing@example.test")).thenReturn(Optional.empty());

        assertThrows(UsernameNotFoundException.class, () -> new DatabaseUserDetailsService(users, mock(UserRoleRepository.class))
                .loadUserByUsername("missing@example.test"));
    }
}
