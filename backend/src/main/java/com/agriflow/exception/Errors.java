package com.agriflow.exception;

import static org.springframework.http.HttpStatus.*;

import java.util.Map;
import org.springframework.dao.*;
import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
public class Errors {

  @ExceptionHandler(ResponseStatusException.class)
  ResponseEntity<?> status(ResponseStatusException e) {
    return ResponseEntity.status(e.getStatusCode()).body(
      Map.of("message", String.valueOf(e.getReason()))
    );
  }

  @ExceptionHandler(EmptyResultDataAccessException.class)
  @ResponseStatus(NOT_FOUND)
  Object missing() {
    return Map.of("message", "Record not found");
  }

  @ExceptionHandler(DuplicateKeyException.class)
  @ResponseStatus(CONFLICT)
  Object duplicate() {
    return Map.of("message", "This record already exists");
  }

  @ExceptionHandler({
    IllegalArgumentException.class,
    MethodArgumentNotValidException.class,
    DataIntegrityViolationException.class,
    org.springframework.http.converter.HttpMessageNotReadableException.class,
    org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class,
  })
  @ResponseStatus(BAD_REQUEST)
  Object invalid() {
    return Map.of("message", "Check the required fields and formats");
  }
}
