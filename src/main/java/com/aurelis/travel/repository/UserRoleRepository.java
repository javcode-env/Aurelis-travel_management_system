package com.aurelis.travel.repository;

import com.aurelis.travel.entity.UserRole;
import com.aurelis.travel.entity.UserRoleId;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRoleRepository extends JpaRepository<UserRole, UserRoleId> {

    Page<UserRole> findById_UserId(Long userId, Pageable pageable);

    Page<UserRole> findById_RoleId(Long roleId, Pageable pageable);

    boolean existsById_UserIdAndRole_Code(Long userId, String roleCode);

    long countByRole_Code(String roleCode);
}
