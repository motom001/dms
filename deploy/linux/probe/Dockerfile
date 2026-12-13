# Rechner mit systemd für die Probe des Linux-Pakets (#1958, deploy/linux/probe.sh): Debian 13 oder Ubuntu 24.04 wie
# frisch installiert, plus systemd als PID 1. Startet mit --privileged --cgroupns=host.
ARG BASIS=debian:13
FROM ${BASIS}
ENV container=docker DEBIAN_FRONTEND=noninteractive
# policy-rc.d der Docker-Images verbietet das Starten von Diensten – auf einem echten Rechner gibt es sie nicht.
RUN apt-get update && apt-get install -y --no-install-recommends systemd systemd-sysv dbus ca-certificates \
  && rm -rf /var/lib/apt/lists/* /usr/sbin/policy-rc.d
STOPSIGNAL SIGRTMIN+3
CMD ["/sbin/init"]
