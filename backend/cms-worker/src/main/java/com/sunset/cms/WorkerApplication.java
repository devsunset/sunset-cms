package com.sunset.cms;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class WorkerApplication {

    /**
     * 애플리케이션을 기동한다.
     *
     * @param args 표준 명령줄 인자(Spring Boot가 해석)
     */
    public static void main(String[] args) {
        SpringApplication.run(WorkerApplication.class, args);
    }
}
