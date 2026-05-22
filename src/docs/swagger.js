const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Gapuya Monie API',
      version: '1.0.0',
      description: `
## Gapuya Monie — Digital Banking Backend

Production-grade fintech backend built on NIBSS by Phoenix.

### Quick Start Flow
1. **Bootstrap**: \`POST /api/system/bootstrap\` — onboard with NIBSS (run once)
2. **Register**: \`POST /api/auth/register\` — create customer account
3. **Login**: \`POST /api/auth/login\` — get access + refresh tokens
4. **KYC**: \`POST /api/customers/kyc\` — submit BVN or NIN
5. **Create Account**: \`POST /api/customers/account\` — open bank account
6. **Transfer**: \`POST /api/transfers\` — send money
7. **Check Status**: \`GET /api/transfers/{ref}/status\` — verify transaction
      `,
      contact: {
        name: 'Gapuya Monie',
        email: 'support@gapuyamonie.com',
      },
    },
    servers: [
      { url: 'http://localhost:3000', description: 'Local development' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      responses: {
        UnauthorizedError: {
          description: 'Access token is missing or invalid',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  success: { type: 'boolean', example: false },
                  message: { type: 'string', example: 'Authentication failed' },
                  code: { type: 'string', example: 'AUTHENTICATION_ERROR' },
                },
              },
            },
          },
        },
      },
    },
  },
  apis: ['./src/modules/**/*.routes.js'],
};

const swaggerSpec = swaggerJsdoc(options);

const setupSwagger = (app) => {
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customCss: '.swagger-ui .topbar { background-color: #1a1a2e; }',
      customSiteTitle: 'Gapuya Monie API Docs',
    })
  );

  app.get('/api/docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });
};

module.exports = { setupSwagger };
