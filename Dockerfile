FROM node:26.15.1-trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git && rm -rf /var/lib/apt/lists/*
RUN npm install -g @earendil-works/pi-roam@1.11.0
COPY plugin /root/.config/pi/plugins/teenytiny
COPY assets/roam.svg /opt/roam.svg
COPY prebuilt /opt/prebuilt
LABEL computer.teenytiny.app.name="Pi Roam" \
      computer.teenytiny.app.description="Pi Roam, in a new tab." \
      computer.teenytiny.app.label="roam" \
      computer.teenytiny.app.port="8080" \
      computer.teenytiny.app.logo="/opt/roam.svg"
ENV HOME=/root PI_ROAM_PREBUILT=/opt/pi-roam-page
WORKDIR /root
# Build the page of Pi Roam now, not at the first start of the VM.
RUN GOGC=50 GOMEMLIMIT=200MiB node /opt/prebuilt/build.mjs
EXPOSE 8080
# Pi Roam builds again after a change, for example a new plugin. With less than
# 2 GB, the build needs a memory limit, or the kernel stops it.
CMD if [ "$(awk '/^MemTotal:/ { print $2 }' /proc/meminfo)" -lt 2097152 ]; then \
      export GOGC="${GOGC:-50}" GOMEMLIMIT="${GOMEMLIMIT:-200MiB}"; \
    fi; \
    exec pi-roam server --port 8080
