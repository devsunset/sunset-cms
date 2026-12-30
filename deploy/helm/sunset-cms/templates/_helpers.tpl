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
{{- define "sunset.serviceAccountName" -}}
{{- if .Values.serviceAccount.name -}}
{{- .Values.serviceAccount.name -}}
{{- else if .Values.serviceAccount.create -}}
{{- include "sunset.fullname" . -}}
{{- else -}}
{{- fail "serviceAccount.create=false requires serviceAccount.name to name an existing ServiceAccount" -}}
{{- end -}}
{{- end -}}
{{- /* Backend env. Takes dict "root" . "inline" bool.
       inline=false reads config from the chart ConfigMap (Deployments).
       inline=true embeds the values directly: the migration Job is a
       pre-install hook and runs before the ConfigMap exists, so it must
       not reference it. Secrets always come from the external Secret,
       which must exist before install (or be synced by the ExternalSecret
       pre-install hook). */ -}}
{{- define "sunset.backendEnv" -}}
{{- $root := .root -}}
{{- $inline := .inline -}}
{{- $cfg := list
  (dict "key" "SPRING_PROFILES_ACTIVE" "value" $root.Values.config.springProfile)
  (dict "key" "SERVER_SSL_ENABLED" "value" $root.Values.config.serverSslEnabled)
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
{{- range $key := list "CMS_EXTERNAL_API_KEY" "CMS_AI_API_KEY" "CMS_GEO_CITATION_CHATGPT_API_KEY" "CMS_GEO_CITATION_PERPLEXITY_API_KEY" "CMS_GEO_CITATION_GEMINI_API_KEY" "CMS_GEO_CITATION_CLAUDE_API_KEY" "SERVER_SSL_KEY_STORE_PASSWORD" "SERVER_SSL_TRUST_STORE_PASSWORD" }}
- name: {{ $key }}
  valueFrom: { secretKeyRef: { name: {{ $root.Values.existingSecret }}, key: {{ $key }}, optional: true } }
{{- end }}
{{- if $root.Values.config.serverSslKeystoreSecretName }}
- name: SERVER_SSL_KEY_STORE
  value: /etc/sunset/keystore/keystore.p12
- name: SERVER_SSL_KEY_STORE_TYPE
  value: PKCS12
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
