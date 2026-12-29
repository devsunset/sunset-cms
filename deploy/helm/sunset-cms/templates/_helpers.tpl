{{- define "sunset.name" -}}sunset-cms{{- end -}}
{{- define "sunset.fullname" -}}
{{- printf "%s-%s" .Release.Name "sunset-cms" | trunc 63 | trimSuffix "-" -}}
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
{{- define "sunset.backendEnv" -}}
- name: SPRING_PROFILES_ACTIVE
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: SPRING_PROFILES_ACTIVE } }
- name: SERVER_SSL_ENABLED
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: SERVER_SSL_ENABLED } }
- name: SPRING_DATASOURCE_URL
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: SPRING_DATASOURCE_URL } }
- name: SPRING_DATASOURCE_USERNAME
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: SPRING_DATASOURCE_USERNAME } }
- name: SPRING_DATA_REDIS_HOST
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: SPRING_DATA_REDIS_HOST } }
- name: SPRING_DATA_REDIS_PORT
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: SPRING_DATA_REDIS_PORT } }
- name: ELASTICSEARCH_HOST
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: ELASTICSEARCH_HOST } }
- name: ELASTICSEARCH_PORT
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: ELASTICSEARCH_PORT } }
- name: ELASTICSEARCH_SCHEME
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: ELASTICSEARCH_SCHEME } }
- name: ELASTICSEARCH_USERNAME
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: ELASTICSEARCH_USERNAME } }
- name: CMS_STORAGE_TYPE
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: CMS_STORAGE_TYPE } }
- name: STORAGE_CLOUD_ENDPOINT
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: STORAGE_CLOUD_ENDPOINT } }
- name: STORAGE_CLOUD_PUBLIC_ENDPOINT
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: STORAGE_CLOUD_PUBLIC_ENDPOINT } }
- name: STORAGE_CLOUD_BUCKET
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: STORAGE_CLOUD_BUCKET } }
- name: CORS_ALLOWED_ORIGINS
  valueFrom: { configMapKeyRef: { name: {{ include "sunset.fullname" . }}-config, key: CORS_ALLOWED_ORIGINS } }
{{- range $key := list "SPRING_DATASOURCE_PASSWORD" "SPRING_DATA_REDIS_PASSWORD" "ELASTICSEARCH_PASSWORD" "STORAGE_CLOUD_ACCESS_KEY" "STORAGE_CLOUD_SECRET_KEY" "CMS_AUTH_PASSWORD_PEPPER" "CMS_STORAGE_SIGNED_URL_SECRET" }}
- name: {{ $key }}
  valueFrom: { secretKeyRef: { name: {{ $.Values.existingSecret }}, key: {{ $key }} } }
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
