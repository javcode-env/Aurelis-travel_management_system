package com.aurelis.travel.service.common;

import com.aurelis.travel.exception.UnauthorizedOperationException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

@Component
public class ServiceSecurityContext {
    private final ObjectProvider<TrustedActorProvider> actorProvider;
    private final ObjectProvider<TrustedOperationAuthorizer> authorizerProvider;

    public ServiceSecurityContext(ObjectProvider<TrustedActorProvider> actorProvider,
                                  ObjectProvider<TrustedOperationAuthorizer> authorizerProvider) {
        this.actorProvider = actorProvider;
        this.authorizerProvider = authorizerProvider;
    }

    public Long requireActorId() {
        TrustedActorProvider provider = actorProvider.getIfAvailable();
        if (provider == null) throw new UnauthorizedOperationException("Authenticated actor integration is not configured");
        return provider.requireCurrentActorId();
    }

    public void requireAdministrator() { authorizer().requireAdministrator(); }
    public void requireFinanceOperator() { authorizer().requireFinanceOperator(); }
    public void requireManager() { authorizer().requireManager(); }
    public void requireEmployee() { authorizer().requireEmployee(); }

    private TrustedOperationAuthorizer authorizer() {
        TrustedOperationAuthorizer authorizer = authorizerProvider.getIfAvailable();
        if (authorizer == null) throw new UnauthorizedOperationException("Authorization integration is not configured");
        return authorizer;
    }
}
