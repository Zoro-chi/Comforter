import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../connection';
import Chapter from './chapter';

interface VerseAttributes {
  id: number;
  chapter_id: number;
  verse_number: number;
  text: string;
}

interface VerseCreationAttributes extends Optional<VerseAttributes, 'id'> {}

class Verse extends Model<VerseAttributes, VerseCreationAttributes> implements VerseAttributes {
  public id!: number;
  public chapter_id!: number;
  public verse_number!: number;
  public text!: string;
}

Verse.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    chapter_id: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    verse_number: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    text: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'verses',
  }
);

Verse.belongsTo(Chapter, { foreignKey: 'chapter_id' });

export default Verse;