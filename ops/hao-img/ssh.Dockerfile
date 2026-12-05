FROM public.ecr.aws/docker/library/alpine@sha256:bc21487101ae47172509130ee1092cc273a831968d64b617776d1f69c81e42ab

RUN apk add --no-cache openssh-client-default curl su-exec \
  && addgroup -S -g 1001 relay \
  && adduser -S -D -H -u 1001 -G relay -s /sbin/nologin relay

COPY ssh-entrypoint.sh ssh-run.sh ssh-healthcheck.sh /usr/local/bin/
RUN chmod 0755 /usr/local/bin/ssh-entrypoint.sh /usr/local/bin/ssh-run.sh /usr/local/bin/ssh-healthcheck.sh

ENTRYPOINT ["/usr/local/bin/ssh-entrypoint.sh"]
