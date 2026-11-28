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
        boolean featured
        int order
    }

    POST_TAG {
        uuid postId PK, FK
        uuid tagId PK, FK
    }

    CATEGORY ||--o{ POST : contains
    POST ||--o{ POST_TAG : has
    TAG ||--o{ POST_TAG : belongs_to
