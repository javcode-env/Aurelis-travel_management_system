package com.aurelis.travel.repository;

import com.aurelis.travel.entity.AppUser;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

    Optional<AppUser> findByEmail(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select account from AppUser account where account.id = :id")
    Optional<AppUser> findByIdForUpdate(@Param("id") Long id);

    boolean existsByEmail(String email);

    Page<AppUser> findByDepartment_IdAndActive(Long departmentId, Boolean active, Pageable pageable);

    @Query("select count(distinct account) from AppUser account join UserRole assignment on assignment.user = account "
            + "where assignment.role.code = 'ADMIN' and account.active = true")
    long countActiveAdministratorAssignments();
}
