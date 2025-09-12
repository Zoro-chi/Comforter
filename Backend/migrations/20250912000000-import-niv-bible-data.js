const { QueryInterface, Sequelize, DataTypes } = require("sequelize");

module.exports = {
  async up(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // First ensure translations table exists
      await queryInterface.createTable(
        "translations",
        {
          id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
          },
          code: {
            type: DataTypes.STRING(10),
            unique: true,
            allowNull: false,
          },
          name: {
            type: DataTypes.STRING(255),
            allowNull: false,
          },
          description: {
            type: DataTypes.TEXT,
            allowNull: true,
          },
          license: {
            type: DataTypes.STRING(255),
            allowNull: true,
          },
        },
        {
          transaction,
          ifNotExists: true,
        }
      );

      // Insert NIV translation record if it doesn't exist
      await queryInterface.sequelize.query(
        `INSERT INTO "translations" ("code", "name", "description", "license") 
         VALUES ('NIV', 'New International Version', 'The New International Version of the Bible', 'Commercial License')
         ON CONFLICT ("code") DO NOTHING;`,
        { transaction }
      );

      // Get the translation ID for NIV
      const [translationResult] = await queryInterface.sequelize.query(
        `SELECT id FROM "translations" WHERE "code" = 'NIV';`,
        { transaction }
      );
      const translationId = translationResult[0]?.id || 4;

      // Drop NIV tables in reverse order if they exist
      await queryInterface.dropTable("NIV_verses", {
        transaction,
        cascade: true,
      });
      await queryInterface.dropTable("NIV_chapters", {
        transaction,
        cascade: true,
      });
      await queryInterface.dropTable("NIV_books", {
        transaction,
        cascade: true,
      });

      // Create NIV_books table
      await queryInterface.createTable(
        "NIV_books",
        {
          id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
          },
          translation_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
              model: "translations",
              key: "id",
            },
          },
          book_number: {
            type: DataTypes.INTEGER,
            allowNull: false,
          },
          name: {
            type: DataTypes.STRING(255),
            allowNull: false,
          },
          abbreviation: {
            type: DataTypes.STRING(10),
            allowNull: false,
          },
        },
        { transaction }
      );

      // Create NIV_chapters table
      await queryInterface.createTable(
        "NIV_chapters",
        {
          id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
          },
          book_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
              model: "NIV_books",
              key: "id",
            },
          },
          chapter_number: {
            type: DataTypes.INTEGER,
            allowNull: false,
          },
        },
        { transaction }
      );

      // Add unique constraint for chapters
      await queryInterface.addConstraint("NIV_chapters", {
        fields: ["book_id", "chapter_number"],
        type: "unique",
        name: "NIV_chapters_book_chapter_unique",
        transaction,
      });

      // Create NIV_verses table
      await queryInterface.createTable(
        "NIV_verses",
        {
          id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
          },
          book_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
          },
          chapter: {
            type: DataTypes.INTEGER,
            allowNull: false,
          },
          verse: {
            type: DataTypes.INTEGER,
            allowNull: false,
          },
          text: {
            type: DataTypes.TEXT,
            allowNull: false,
          },
          tsvector: {
            type: "TSVECTOR",
            allowNull: true,
          },
        },
        { transaction }
      );

      // Create GIN index for full-text search
      await queryInterface.sequelize.query(
        'CREATE INDEX IF NOT EXISTS idx_niv_verses_tsvector ON "NIV_verses" USING GIN(tsvector);',
        { transaction }
      );

      // Create trigger function for tsvector updates
      await queryInterface.sequelize.query(
        `
        CREATE OR REPLACE FUNCTION update_verse_tsvector()
        RETURNS TRIGGER AS $$
        BEGIN
            NEW.tsvector := to_tsvector('english', COALESCE(NEW.text, ''));
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
      `,
        { transaction }
      );

      // Create trigger for NIV verses
      await queryInterface.sequelize.query(
        `
        DROP TRIGGER IF EXISTS trig_update_niv_verse_tsvector ON "NIV_verses";
        CREATE TRIGGER trig_update_niv_verse_tsvector
        BEFORE INSERT OR UPDATE ON "NIV_verses"
        FOR EACH ROW EXECUTE FUNCTION update_verse_tsvector();
      `,
        { transaction }
      );

      // Import NIV books data
      const books = [
        [67, translationId, 1, "Genesis", "Gen"],
        [68, translationId, 2, "Exodus", "Exod"],
        [69, translationId, 3, "Leviticus", "Lev"],
        [70, translationId, 4, "Numbers", "Num"],
        [71, translationId, 5, "Deuteronomy", "Deut"],
        [72, translationId, 6, "Joshua", "Josh"],
        [73, translationId, 7, "Judges", "Judg"],
        [74, translationId, 8, "Ruth", "Ruth"],
        [75, translationId, 9, "1 Samuel", "1Sam"],
        [76, translationId, 10, "2 Samuel", "2Sam"],
        [77, translationId, 11, "1 Kings", "1Kgs"],
        [78, translationId, 12, "2 Kings", "2Kgs"],
        [79, translationId, 13, "1 Chronicles", "1Chr"],
        [80, translationId, 14, "2 Chronicles", "2Chr"],
        [81, translationId, 15, "Ezra", "Ezra"],
        [82, translationId, 16, "Nehemiah", "Neh"],
        [83, translationId, 17, "Esther", "Esth"],
        [84, translationId, 18, "Job", "Job"],
        [85, translationId, 19, "Psalm", "Ps"],
        [86, translationId, 20, "Proverbs", "Prov"],
        [87, translationId, 21, "Ecclesiastes", "Eccl"],
        [88, translationId, 22, "Song of Songs", "Song"],
        [89, translationId, 23, "Isaiah", "Isa"],
        [90, translationId, 24, "Jeremiah", "Jer"],
        [91, translationId, 25, "Lamentations", "Lam"],
        [92, translationId, 26, "Ezekiel", "Ezek"],
        [93, translationId, 27, "Daniel", "Dan"],
        [94, translationId, 28, "Hosea", "Hos"],
        [95, translationId, 29, "Joel", "Joel"],
        [96, translationId, 30, "Amos", "Amos"],
        [97, translationId, 31, "Obadiah", "Obad"],
        [98, translationId, 32, "Jonah", "Jonah"],
        [99, translationId, 33, "Micah", "Mic"],
        [100, translationId, 34, "Nahum", "Nah"],
        [101, translationId, 35, "Habakkuk", "Hab"],
        [102, translationId, 36, "Zephaniah", "Zeph"],
        [103, translationId, 37, "Haggai", "Hag"],
        [104, translationId, 38, "Zechariah", "Zech"],
        [105, translationId, 39, "Malachi", "Mal"],
        [106, translationId, 40, "Matthew", "Matt"],
        [107, translationId, 41, "Mark", "Mark"],
        [108, translationId, 42, "Luke", "Luke"],
        [109, translationId, 43, "John", "John"],
        [110, translationId, 44, "Acts", "Acts"],
        [111, translationId, 45, "Romans", "Rom"],
        [112, translationId, 46, "1 Corinthians", "1Cor"],
        [113, translationId, 47, "2 Corinthians", "2Cor"],
        [114, translationId, 48, "Galatians", "Gal"],
        [115, translationId, 49, "Ephesians", "Eph"],
        [116, translationId, 50, "Philippians", "Phil"],
        [117, translationId, 51, "Colossians", "Col"],
        [118, translationId, 52, "1 Thessalonians", "1Thess"],
        [119, translationId, 53, "2 Thessalonians", "2Thess"],
        [120, translationId, 54, "1 Timothy", "1Tim"],
        [121, translationId, 55, "2 Timothy", "2Tim"],
        [122, translationId, 56, "Titus", "Titus"],
        [123, translationId, 57, "Philemon", "Phlm"],
        [124, translationId, 58, "Hebrews", "Heb"],
        [125, translationId, 59, "James", "Jas"],
        [126, translationId, 60, "1 Peter", "1Pet"],
        [127, translationId, 61, "2 Peter", "2Pet"],
        [128, translationId, 62, "1 John", "1John"],
        [129, translationId, 63, "2 John", "2John"],
        [130, translationId, 64, "3 John", "3John"],
        [131, translationId, 65, "Jude", "Jude"],
        [132, translationId, 66, "Revelations", "Rev"],
      ];

      await queryInterface.bulkInsert(
        "NIV_books",
        books.map(([id, translation_id, book_number, name, abbreviation]) => ({
          id,
          translation_id,
          book_number,
          name,
          abbreviation,
        })),
        { transaction }
      );

      await transaction.commit();
      console.log("✅ NIV Bible tables created successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ NIV migration failed:", error);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Drop tables in reverse order
      await queryInterface.dropTable("NIV_verses", {
        transaction,
        cascade: true,
      });
      await queryInterface.dropTable("NIV_chapters", {
        transaction,
        cascade: true,
      });
      await queryInterface.dropTable("NIV_books", {
        transaction,
        cascade: true,
      });

      // Remove NIV translation
      await queryInterface.sequelize.query(
        `DELETE FROM "translations" WHERE "code" = 'NIV';`,
        { transaction }
      );

      await transaction.commit();
      console.log("✅ NIV Bible tables dropped successfully");
    } catch (error) {
      await transaction.rollback();
      console.error("❌ NIV rollback failed:", error);
      throw error;
    }
  },
};
