# Rechner mit systemd für die Probe des Linux-Pakets (#1958, deploy/linux/probe.sh): Debian 13 oder Ubuntu 24.04 wie
# frisch installiert, plus systemd als PID 1. Startet mit --privileged --cgroupns=host.
# Je System eine Stufe mit festem Digest (Scorecard „Pinned-Dependencies“; ein „FROM ${BASIS}“ kann niemand prüfen):
# probe.sh baut mit --target debian-13 bzw. ubuntu-24.04. Dependabot (Ökosystem docker, dieser Ordner) hebt die Digests.
# Beide Stufen sind gleich; ein weiteres System bekommt eine eigene Stufe mit denselben Zeilen.

FROM debian:13@sha256:a6a49c76a9f57125e5351d1fabd20e68b6ee5a0d4a2346dc95e793f240f081c9 AS debian-13
ENV container=docker DEBIAN_FRONTEND=noninteractive
# policy-rc.d der Docker-Images verbietet das Starten von Diensten – auf einem echten Rechner gibt es sie nicht.
RUN apt-get update && apt-get install -y --no-install-recommends systemd systemd-sysv dbus ca-certificates \
  && rm -rf /var/lib/apt/lists/* /usr/sbin/policy-rc.d
STOPSIGNAL SIGRTMIN+3
CMD ["/sbin/init"]

FROM ubuntu:26.04@sha256:a8417def3fc37c2d8cf513fe69ef871d415a45a27847779fae461c5047710edd AS ubuntu-24.04
ENV container=docker DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends systemd systemd-sysv dbus ca-certificates \
  && rm -rf /var/lib/apt/lists/* /usr/sbin/policy-rc.d
STOPSIGNAL SIGRTMIN+3
CMD ["/sbin/init"]
