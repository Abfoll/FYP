const { gql } = require('apollo-server-express');

const typeDefs = gql`
  type Query {
    health: String!
  }
`;

const resolvers = {
  Query: {
    health: () => 'ok'
  }
};

module.exports = { typeDefs, resolvers };
