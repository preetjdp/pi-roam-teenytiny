FROM node:26.15.1-trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git && rm -rf /var/lib/apt/lists/*
RUN npm install -g @earendil-works/pi-roam@1.11.0
COPY server.ts /opt/server.ts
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
CMD ["node", "/opt/server.ts"]
