package com.agriflow.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "users")
public class Account {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public String email, password, role;

  protected Account() {}

  public Account(String email, String password, String role) {
    this.email = email;
    this.password = password;
    this.role = role;
  }
}
