CREATE TABLE books (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    abbreviation VARCHAR(10) NOT NULL
);

CREATE TABLE chapters (
    id SERIAL PRIMARY KEY,
    book_id INT REFERENCES books(id),
    chapter_number INT NOT NULL
);

CREATE TABLE verses (
    id SERIAL PRIMARY KEY,
    chapter_id INT REFERENCES chapters(id),
    verse_number INT NOT NULL,
    text TEXT NOT NULL
);