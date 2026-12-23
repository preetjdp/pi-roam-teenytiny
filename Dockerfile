FROM node:26.15.1-trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git && rm -rf /var/lib/apt/lists/*
RUN npm install -g @earendil-works/pi-roam@1.11.0
COPY start.mjs /opt/start.mjs
COPY plugin /root/.config/pi/plugins/teenytiny
ENV HOME=/root
WORKDIR /root
EXPOSE 8080
CMD ["node", "/opt/start.mjs"]
