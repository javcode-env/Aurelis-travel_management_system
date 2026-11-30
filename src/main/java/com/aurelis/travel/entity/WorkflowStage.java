package com.aurelis.travel.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(
        name = "workflow_stage",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_workflow_stage_order",
                columnNames = {"workflow_definition_id", "step_order"}
        )
)
public class WorkflowStage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "workflow_definition_id", referencedColumnName = "id", nullable = false)
    private WorkflowDefinition workflowDefinition;

    @Column(name = "step_order", nullable = false)
    private Integer stepOrder;

    @Column(name = "stage", nullable = false, length = 30)
    private String stage;

    protected WorkflowStage() {
    }

    public static WorkflowStage create(WorkflowDefinition definition, Integer stepOrder, String stage) {
        WorkflowStage workflowStage = new WorkflowStage();
        workflowStage.workflowDefinition = definition;
        workflowStage.stepOrder = stepOrder;
        workflowStage.stage = stage;
        return workflowStage;
    }

    public Long getId() {
        return id;
    }

    public WorkflowDefinition getWorkflowDefinition() {
        return workflowDefinition;
    }

    public void setWorkflowDefinition(WorkflowDefinition workflowDefinition) {
        this.workflowDefinition = workflowDefinition;
    }

    public Integer getStepOrder() {
        return stepOrder;
    }

    public void setStepOrder(Integer stepOrder) {
        this.stepOrder = stepOrder;
    }

    public String getStage() {
        return stage;
    }

    public void setStage(String stage) {
        this.stage = stage;
    }
}
