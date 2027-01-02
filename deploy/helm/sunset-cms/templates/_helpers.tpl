{{- define "sunset.name" -}}sunset-cms{{- end -}}
{{- /* Truncate to 43 so the longest suffix ("-fe-publish-headless", 20
       chars) still fits the 63-char DNS label limit for Service names.
       Names of 43 chars or fewer are unchanged. */ -}}
{{- define "sunset.fullname" -}}
{{- printf "%s-%s" .Release.Name "sunset-cms" | trunc 43 | trimSuffix "-" -}}
{{- end -}}
{{- define "sunset.labels" -}}
app.kubernetes.io/name: sunset-cms
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}
{{- end -}}
{{- define "sunset.image" -}}
{{- $root := index . 0 -}}{{- $svc := index . 1 -}}
{{- $tag := $svc.image.tag | default $root.Values.image.tag -}}
{{- if $root.Values.image.registry -}}
{{- printf "%s/%s:%s" $root.Values.image.registry $svc.image.repository $tag -}}
{{- else -}}
{{- printf "%s:%s" $svc.image.repository $tag -}}
{{- end -}}
{{- end -}}
{{- /* Backend (api-author/api-publish/worker) in-cluster TLS.
       serverSslEnabled accepts the string "true"/"false" (values default)
       and the boolean true/false (--set). Anything else is a typo and
       must fail rendering instead of silently serving plain HTTP. */ -}}
{{- define "sunset.backendTlsEnabled" -}}
{{- eq (toString .Values.config.serverSslEnabled) "true" -}}
{{- end -}}
{{- /* Fail fast on every half-configured backend-TLS combination.
       One-way TLS is fully wired by the chart (HTTPS probes, https://
       frontend-to-API URLs, frontend CA verification); mTLS is not,
       because neither the kubelet probes nor the frontends can present
       a client certificate, so client-auth other than "none" is
       rejected here rather than breaking probes after install. */ -}}
{{- define "sunset.validateBackendTls" -}}
{{- $enabled := toString .Values.config.serverSslEnabled -}}
{{- if not (has $enabled (list "true" "false")) -}}
{{- fail (printf "config.serverSslEnabled must be \"true\" or \"false\", got %q" $enabled) -}}
{{- end -}}
{{- $clientAuth := .Values.config.serverSslClientAuth | default "none" -}}
{{- if ne $clientAuth "none" -}}
{{- fail (printf "config.serverSslClientAuth=%q is not supported by this chart: mTLS would break the kubelet probes and frontends, which have no client certificate; keep \"none\"" $clientAuth) -}}
{{- end -}}
{{- if eq $enabled "true" -}}
{{- if not .Values.config.serverSslKeystoreSecretName -}}
{{- fail "config.serverSslEnabled=true requires config.serverSslKeystoreSecretName (Secret with key keystore.p12)" -}}
{{- end -}}
{{- if not .Values.config.serverSslCaSecretName -}}
{{- fail "config.serverSslEnabled=true requires config.serverSslCaSecretName (Secret with key ca.crt) so the frontends can verify the backend certificate" -}}
{{- end -}}
{{- else -}}
{{- if or .Values.config.serverSslKeystoreSecretName .Values.config.serverSslCaSecretName -}}
{{- fail "config.serverSslKeystoreSecretName/serverSslCaSecretName are set but config.serverSslEnabled is false: enable backend TLS or remove the secret names" -}}
{{- end -}}
{{- end -}}
{{- end -}}
{{- define "sunset.serviceAccountName" -}}
{{- if .Values.serviceAccount.name -}}
{{- .Values.serviceAccount.name -}}
{{- else if .Values.serviceAccount.create -}}
{{- include "sunset.fullname" . -}}
{{- else -}}
{{- fail "serviceAccount.create=false requires serviceAccount.name to name an existing ServiceAccount" -}}
{{- end -}}
{{- end -}}
{{- /* Backend env. Takes dict "root" . "inline" bool "migration" bool.
       inline=false reads config from the chart ConfigMap (Deployments).
       inline=true embeds the values directly: the migration Job is a
       pre-install hook and runs before the ConfigMap exists, so it must
       not reference it. Secrets always come from the external Secret,
       which must exist before install (or be synced by the ExternalSecret
       pre-install hook). migration=true forces backend TLS off: the Job
       runs with web-application-type=none and has no keystore mount, so
       it must not inherit the serving TLS settings. */ -}}
{{- define "sunset.backendEnv" -}}
{{- $root := .root -}}
{{- $inline := .inline -}}
{{- $migration := .migration | default false -}}
{{- $tls := and (not $migration) (eq (toString $root.Values.config.serverSslEnabled) "true") -}}
{{- $cfg := list
  (dict "key" "SPRING_PROFILES_ACTIVE" "value" $root.Values.config.springProfile)
  (dict "key" "SERVER_SSL_ENABLED" "value" (ternary "true" "false" $tls))
  (dict "key" "SERVER_SSL_CLIENT_AUTH" "value" "none")
  (dict "key" "SPRING_DATASOURCE_URL" "value" $root.Values.config.datasourceUrl)
  (dict "key" "SPRING_DATASOURCE_USERNAME" "value" $root.Values.config.datasourceUsername)
  (dict "key" "SPRING_DATA_REDIS_HOST" "value" $root.Values.config.redisHost)
  (dict "key" "SPRING_DATA_REDIS_PORT" "value" $root.Values.config.redisPort)
  (dict "key" "ELASTICSEARCH_HOST" "value" $root.Values.config.elasticsearchHost)
  (dict "key" "ELASTICSEARCH_PORT" "value" $root.Values.config.elasticsearchPort)
  (dict "key" "ELASTICSEARCH_SCHEME" "value" $root.Values.config.elasticsearchScheme)
  (dict "key" "ELASTICSEARCH_USERNAME" "value" $root.Values.config.elasticsearchUsername)
  (dict "key" "CMS_STORAGE_TYPE" "value" $root.Values.config.storageType)
  (dict "key" "STORAGE_CLOUD_ENDPOINT" "value" $root.Values.config.storageEndpoint)
  (dict "key" "STORAGE_CLOUD_PUBLIC_ENDPOINT" "value" $root.Values.config.storagePublicEndpoint)
  (dict "key" "STORAGE_CLOUD_BUCKET" "value" $root.Values.config.storageBucket)
  (dict "key" "CORS_ALLOWED_ORIGINS" "value" $root.Values.config.corsAllowedOrigins)
  (dict "key" "CMS_AI_PROVIDER" "value" $root.Values.config.aiProvider)
  (dict "key" "CMS_AI_BASE_URL" "value" $root.Values.config.aiBaseUrl)
  (dict "key" "CMS_AI_MODEL" "value" $root.Values.config.aiModel)
  (dict "key" "CMS_AI_MONTHLY_TOKEN_LIMIT" "value" $root.Values.config.aiMonthlyTokenLimit)
  (dict "key" "CMS_AI_TIMEOUT_SECONDS" "value" $root.Values.config.aiTimeoutSeconds)
  (dict "key" "CMS_GEO_CITATION_CRON" "value" $root.Values.config.geoCitationCron)
  (dict "key" "CMS_GEO_CITATION_SITE_DOMAIN" "value" $root.Values.config.geoCitationSiteDomain)
-}}
{{- range $item := $cfg }}
- name: {{ $item.key }}
{{- if $inline }}
  value: {{ $item.value | quote }}
{{- else }}
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" $root }}-config, key: {{ $item.key }} } }
{{- end }}
{{- end }}
{{- range $key := list "SPRING_DATASOURCE_PASSWORD" "SPRING_DATA_REDIS_PASSWORD" "ELASTICSEARCH_PASSWORD" "STORAGE_CLOUD_ACCESS_KEY" "STORAGE_CLOUD_SECRET_KEY" "CMS_AUTH_PASSWORD_PEPPER" "CMS_STORAGE_SIGNED_URL_SECRET" "CMS_REVALIDATE_SECRET" }}
- name: {{ $key }}
  valueFrom: { secretKeyRef: { name: {{ $root.Values.existingSecret }}, key: {{ $key }} } }
{{- end }}
{{- range $key := list "CMS_EXTERNAL_API_KEY" "CMS_AI_API_KEY" "CMS_GEO_CITATION_CHATGPT_API_KEY" "CMS_GEO_CITATION_PERPLEXITY_API_KEY" "CMS_GEO_CITATION_GEMINI_API_KEY" "CMS_GEO_CITATION_CLAUDE_API_KEY" }}
- name: {{ $key }}
  valueFrom: { secretKeyRef: { name: {{ $root.Values.existingSecret }}, key: {{ $key }}, optional: true } }
{{- end }}
{{- if $tls }}
{{/* Keystore password is required (not optional) when TLS is on: a
     missing key then fails pod creation with a clear message instead
     of a Tomcat keystore-load error. No trust store is wired: the
     chart supports one-way TLS only (client-auth none, validated). */}}
- name: SERVER_SSL_KEY_STORE_PASSWORD
  valueFrom: { secretKeyRef: { name: {{ $root.Values.existingSecret }}, key: SERVER_SSL_KEY_STORE_PASSWORD } }
- name: SERVER_SSL_KEY_STORE
  value: /etc/sunset/keystore/keystore.p12
- name: SERVER_SSL_KEY_STORE_TYPE
  value: PKCS12
- name: SERVER_SSL_TRUST_STORE
  value: ""
{{- end }}
{{- end -}}
{{- define "sunset.podSecurity" -}}
securityContext:
  runAsNonRoot: true
  runAsUser: 10001
  seccompProfile: { type: RuntimeDefault }
{{- end -}}
{{- define "sunset.containerSecurity" -}}
securityContext:
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities: { drop: [ALL] }
{{- end -}}
