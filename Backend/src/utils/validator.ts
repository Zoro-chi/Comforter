import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const ajv = new Ajv();
addFormats(ajv);

export const validateRequest = <T>(data: any, schema: any): string | null => {
  const validate = ajv.compile(schema);
  const valid = validate(data);
  if (!valid) {
    return ajv.errorsText(validate.errors);
  }
  return null;
};