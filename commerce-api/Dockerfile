FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml ./
COPY src ./src
RUN mvn -B -Dmaven.test.skip=true package

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/target/*.jar /app/app.jar
COPY deploy-entrypoint.sh ./deploy-entrypoint.sh
RUN sed -i 's/\r$//' deploy-entrypoint.sh && chmod +x deploy-entrypoint.sh
ENV SERVER_PORT=8080 SPRING_FLYWAY_ENABLED=true SPRING_JPA_HIBERNATE_DDL_AUTO=validate
EXPOSE 8080
ENTRYPOINT ["/app/deploy-entrypoint.sh"]
