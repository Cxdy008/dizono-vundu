This document describe all the entities for my personal website

erDiagram
    USER {
        uuid id PK
        string name
        string email UK
        string password
        timestamp createdAt
        timestamp updatedAt
    }

    CATEGORY {
        uuid id PK
        string name
        string slug UK
    }

    TAG {
        uuid id PK
        string name
        string slug UK
    }

    POST {
        uuid id PK
        string title
        string slug UK
        string summary
        text content
        string coverImage
        string lang "original language: en | pt"
        boolean published
        timestamp publishedAt
        timestamp createdAt
        timestamp updatedAt
        uuid categoryId FK
    }

    PROJECT {
        uuid id PK
        string title
        string slug UK
        text description
        string_array technologies
        string githubUrl
        string deployUrl
        string imageUrl
        string lang "original language: en | pt"
        boolean featured
        int order
        text content "optional Markdown write-up"
    }

    POST_TRANSLATION {
        uuid postId PK, FK
        string lang PK
        string title
        text summary
        text content
    }

    PROJECT_TRANSLATION {
        uuid projectId PK, FK
        string lang PK
        string title "null: keep the original"
        text description
        text content "null: keep the original"
    }

    POST_TAG {
        uuid postId PK, FK
        uuid tagId PK, FK
    }

    CATEGORY ||--o{ POST : contains
    POST ||--o{ POST_TAG : has
    TAG ||--o{ POST_TAG : belongs_to
    POST ||--o{ POST_TRANSLATION : translated_as
    PROJECT ||--o{ PROJECT_TRANSLATION : translated_as
