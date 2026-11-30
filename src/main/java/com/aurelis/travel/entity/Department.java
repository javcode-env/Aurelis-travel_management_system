package com.aurelis.travel.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(
        name = "department",
        uniqueConstraints = @UniqueConstraint(name = "uk_department_code", columnNames = "code"),
        indexes = @Index(name = "idx_department_manager_user", columnList = "manager_user_id")
)
public class Department {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @Column(name = "code", nullable = false, length = 30)
    private String code;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "manager_user_id", referencedColumnName = "id")
    private AppUser managerUser;

    @Column(name = "active", nullable = false)
    private Boolean active = Boolean.TRUE;

    protected Department() {
    }

    public static Department create(String code, String name, AppUser managerUser, Boolean active) {
        Department department = new Department();
        department.code = code;
        department.name = name;
        department.managerUser = managerUser;
        department.active = active == null ? Boolean.TRUE : active;
        return department;
    }

    public Long getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public AppUser getManagerUser() {
        return managerUser;
    }

    public void setManagerUser(AppUser managerUser) {
        this.managerUser = managerUser;
    }

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }
}
