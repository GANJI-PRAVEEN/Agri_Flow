FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
COPY docker-settings.xml .
COPY src src
RUN mvn -s docker-settings.xml -B -ntp package
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /src/target/agriflow-1.0.0.jar app.jar
USER 10001
ENTRYPOINT ["java","-jar","app.jar"]
