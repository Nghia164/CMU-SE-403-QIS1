FROM golang:1.26-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /out/api ./cmd/api \
 && CGO_ENABLED=0 go build -o /out/dbgateway ./cmd/dbgateway \
 && CGO_ENABLED=0 go build -o /out/migrate ./cmd/migrate \
 && CGO_ENABLED=0 go build -o /out/checkservices ./cmd/checkservices

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/api /api
COPY --from=build /out/dbgateway /dbgateway
COPY --from=build /out/migrate /migrate
COPY --from=build /out/checkservices /checkservices
EXPOSE 8080
ENTRYPOINT ["/api"]
