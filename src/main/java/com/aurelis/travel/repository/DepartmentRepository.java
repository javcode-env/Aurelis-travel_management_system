package com.aurelis.travel.repository;

import com.aurelis.travel.entity.Department;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface DepartmentRepository extends JpaRepository<Department, Long> {

    Optional<Department> findByCode(String code);

    Page<Department> findByActive(Boolean active, Pageable pageable);
}
