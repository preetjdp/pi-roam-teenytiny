FROM node:26.15.1-trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git && rm -rf /var/lib/apt/lists/*
RUN npm install -g @earendil-works/pi-roam@1.11.0
COPY plugin /root/.config/pi/plugins/teenytiny
COPY assets/roam.svg /opt/roam.svg
LABEL computer.teenytiny.app.name="Pi Roam" \
      computer.teenytiny.app.description="Pi Roam, in a new tab." \
      computer.teenytiny.app.label="roam" \
      computer.teenytiny.app.port="8080" \
      computer.teenytiny.app.logo="/opt/roam.svg"
ENV HOME=/root
WORKDIR /root
EXPOSE 8080
# Pi Roam builds its page with esbuild (Go) at the first request: curl makes
# that request at the start. With less than 2 GB, the build needs a memory
# limit, or the kernel stops it.
CMD if [ "$(awk '/^MemTotal:/ { print $2 }' /proc/meminfo)" -lt 2097152 ]; then \
      export GOGC="${GOGC:-50}" GOMEMLIMIT="${GOMEMLIMIT:-200MiB}"; \
    fi; \
    (curl -s -o /dev/null --retry 60 --retry-delay 1 --retry-connrefused http://localhost:8080/ &); \
    exec pi-roam server --port 8080
