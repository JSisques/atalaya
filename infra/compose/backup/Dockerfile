# The major version has to be the one of the `postgres` service: pg_dump cannot
# read a newer server.
FROM postgres:18-alpine
RUN apk add --no-cache rclone \
  && install -d -o postgres -g postgres -m 700 /backups
COPY --chmod=755 backup.sh /usr/local/bin/backup
COPY --chmod=755 restore.sh /usr/local/bin/restore
# rclone only reads the environment. The remote `s3` is the storage, and `outside`
# encrypts what goes to it, but not the names, which only have the date.
ENV RCLONE_CONFIG=/dev/null \
  RCLONE_CONFIG_S3_TYPE=s3 \
  RCLONE_CONFIG_S3_PROVIDER=Other \
  RCLONE_CONFIG_OUTSIDE_TYPE=crypt \
  RCLONE_CONFIG_OUTSIDE_FILENAME_ENCRYPTION=off \
  RCLONE_CONFIG_OUTSIDE_DIRECTORY_NAME_ENCRYPTION=false
# The bucket exists: without this, it needs permission to create it.
ENV RCLONE_CONFIG_S3_NO_CHECK_BUCKET=true
USER postgres
ENTRYPOINT []
CMD ["backup", "schedule"]
