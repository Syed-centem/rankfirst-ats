FROM node:20-alpine AS frontend-build
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM maven:3.9.9-eclipse-temurin-17 AS backend-build
WORKDIR /backend
COPY backend/pom.xml ./
RUN mvn -B dependency:go-offline
COPY backend/src ./src
COPY --from=frontend-build /frontend/dist ./src/main/resources/static
RUN mvn -B -DskipTests package

FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
COPY --from=backend-build /backend/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "if [ -n \"$DATABASE_URL\" ] && [ -z \"$SPRING_DATASOURCE_URL\" ]; then export SPRING_DATASOURCE_USERNAME=$(printf '%s' \"$DATABASE_URL\" | sed -E 's|^postgres(ql)?://([^:]+):.*|\\2|'); export SPRING_DATASOURCE_PASSWORD=$(printf '%s' \"$DATABASE_URL\" | sed -E 's|^postgres(ql)?://[^:]+:([^@]+)@.*|\\2|'); DB_HOST_PATH=$(printf '%s' \"$DATABASE_URL\" | sed -E 's|^postgres(ql)?://[^@]+@||'); export SPRING_DATASOURCE_URL=\"jdbc:postgresql://${DB_HOST_PATH}\"; fi; exec java -Xms128m -Xmx340m -Dserver.port=${PORT:-8080} -jar app.jar"]
