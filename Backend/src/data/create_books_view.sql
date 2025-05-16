-- Create a view that provides book names for easier searching

-- First check if the books table exists
DO $$
BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'books') THEN
        -- Create a view that maps book_id to book_name
        CREATE OR REPLACE VIEW books_view AS
        SELECT 
            id AS book_id,
            name AS book_name
        FROM books;
        
        RAISE NOTICE 'books_view created successfully';
    ELSE
        -- Create a simple mapping table if the books table doesn't exist
        CREATE TABLE IF NOT EXISTS books_mapping (
            book_id INTEGER PRIMARY KEY,
            book_name TEXT NOT NULL
        );
        
        -- Insert standard Bible book mappings
        INSERT INTO books_mapping (book_id, book_name) VALUES
        (1, 'Genesis'), (2, 'Exodus'), (3, 'Leviticus'), (4, 'Numbers'), (5, 'Deuteronomy'),
        (6, 'Joshua'), (7, 'Judges'), (8, 'Ruth'), (9, '1 Samuel'), (10, '2 Samuel'),
        (11, '1 Kings'), (12, '2 Kings'), (13, '1 Chronicles'), (14, '2 Chronicles'),
        (15, 'Ezra'), (16, 'Nehemiah'), (17, 'Esther'), (18, 'Job'), (19, 'Psalms'),
        (20, 'Proverbs'), (21, 'Ecclesiastes'), (22, 'Song of Solomon'), (23, 'Isaiah'),
        (24, 'Jeremiah'), (25, 'Lamentations'), (26, 'Ezekiel'), (27, 'Daniel'),
        (28, 'Hosea'), (29, 'Joel'), (30, 'Amos'), (31, 'Obadiah'), (32, 'Jonah'),
        (33, 'Micah'), (34, 'Nahum'), (35, 'Habakkuk'), (36, 'Zephaniah'), (37, 'Haggai'),
        (38, 'Zechariah'), (39, 'Malachi'), (40, 'Matthew'), (41, 'Mark'), (42, 'Luke'),
        (43, 'John'), (44, 'Acts'), (45, 'Romans'), (46, '1 Corinthians'), (47, '2 Corinthians'),
        (48, 'Galatians'), (49, 'Ephesians'), (50, 'Philippians'), (51, 'Colossians'),
        (52, '1 Thessalonians'), (53, '2 Thessalonians'), (54, '1 Timothy'), (55, '2 Timothy'),
        (56, 'Titus'), (57, 'Philemon'), (58, 'Hebrews'), (59, 'James'), (60, '1 Peter'),
        (61, '2 Peter'), (62, '1 John'), (63, '2 John'), (64, '3 John'), (65, 'Jude'),
        (66, 'Revelation')
        ON CONFLICT (book_id) DO NOTHING;
        
        -- Create the view based on our mapping table
        CREATE OR REPLACE VIEW books_view AS
        SELECT 
            book_id,
            book_name
        FROM books_mapping;
        
        RAISE NOTICE 'books_mapping table and books_view created successfully';
    END IF;
END
$$;
