# Copias de Seguridad Automáticas ($0/mes) — MediSync

MediSync utiliza capas gratuitas (Supabase Free + Render Free + Vercel Hobby). Como **Supabase Free no incluye backups automáticos diarios ni PITR** y pausa proyectos tras **7 días de inactividad**, el repositorio incluye un workflow automatizado en `.github/workflows/supabase-backup.yml`.

## Qué hace el workflow cada día (02:00 AM Colombia)
1. **Keep-Alive real en PostgreSQL**: ejecuta `SELECT NOW()` para reiniciar el contador de inactividad de 7 días en Supabase Free.
2. **Backup diario de PostgreSQL cifrado (AES-256)**: ejecuta `pg_dump --format=custom --schema=public`, cifra el archivo con `gpg --cipher-algo AES256` antes de subirlo y conserva **7 backups diarios + 4 semanales**.
3. **Backup incremental de Storage (`documentos-medicos`)**: usa `rclone copy` contra el endpoint S3 de Supabase para descargar **únicamente archivos nuevos** (cuidando el límite gratuito de 5 GB/mes de egress) y guarda borrados accidentales durante **30 días** en `storage/archive/`.

## Secretos a configurar en GitHub (`Settings → Secrets and variables → Actions`)
| Secret | Descripción |
| :--- | :--- |
| `SUPABASE_DIRECT_DB_URL` | URL de conexión **Session Pooler (`:5432`)** o **Direct** de Supabase (NO Transaction Pooler `:6543`). |
| `BACKUP_ENCRYPTION_KEY` | Frase secreta larga para cifrar/descifrar los dumps con AES-256 (guarda una copia offline segura). |
| `RCLONE_CONFIG_DATA` | Contenido de tu `rclone.conf` con el remote destino (`[backup-dest]` apuntando a Google Drive o Cloudflare R2, preferiblemente envuelto en `rclone crypt`) y opcionalmente `[supabase-s3]` para los PDFs. |
| `RCLONE_DEST_REMOTE` *(opcional)* | Ruta destino en rclone. Por defecto: `backup-dest:medisync-backups`. |
| `SUPABASE_S3_REMOTE` *(opcional)* | Bucket origen S3. Por defecto: `supabase-s3:documentos-medicos`. |

## Cómo restaurar un backup (DR Drill)
```bash
# 1. Descifrar el backup
gpg --decrypt --output medisync_db.dump medisync_db_YYYY-MM-DD.dump.gpg

# 2. Restaurar sobre la base de datos PostgreSQL destino
pg_restore --clean --if-exists --no-owner --no-privileges \
  --dbname="$SUPABASE_DIRECT_DB_URL" medisync_db.dump

# 3. Si restauras en un proyecto Supabase nuevo, re-aplicar el bloqueo de roles públicos (RLS default-deny):
psql "$SUPABASE_DIRECT_DB_URL" -c "
  REVOKE ALL ON TABLE public.users, public.familiares, public.citas, public.documentos FROM anon, authenticated;
"
```

> Nota: Si aún no configuras `RCLONE_CONFIG_DATA`, el workflow ejecuta el Keep-Alive diario y valida el `pg_dump` cifrado en verde con un aviso (`::warning::`). Al configurar `RCLONE_CONFIG_DATA` con un remote `[backup-dest]` tipo `crypt` y `[supabase-s3]`, activa además la subida diaria del dump y `rclone sync` con archivo de borrados por 30 días en `storage/archive/`.
