export interface Entity {
  id: string;
  name: string;
  type: string;
  description?: string;
  properties?: Record<string, any>;
}

export interface Relationship {
  id: string;
  source: string;
  target: string;
  type: string;
  properties?: Record<string, any>;
}

export interface GraphQueryOptions {
  limit?: number;
  skip?: number;
  orderBy?: string;
  direction?: 'asc' | 'desc';
  filter?: Record<string, any>;
}

export interface KnowledgeGraphService {
  /**
   * Add an entity to the knowledge graph
   * @param entity The entity to add
   * @returns Promise resolving to the ID of the created entity
   */
  addEntity(entity: Omit<Entity, 'id'>): Promise<string>;
  
  /**
   * Add a relationship between entities in the knowledge graph
   * @param relationship The relationship to add
   * @returns Promise resolving to the ID of the created relationship
   */
  addRelationship(relationship: Omit<Relationship, 'id'>): Promise<string>;
  
  /**
   * Query for entities matching specific criteria
   * @param type Optional entity type to filter by
   * @param properties Optional properties to match
   * @param options Query options like limit, skip, etc.
   * @returns Promise resolving to matching entities
   */
  queryEntities(
    type?: string, 
    properties?: Record<string, any>,
    options?: GraphQueryOptions
  ): Promise<Entity[]>;
  
  /**
   * Query for relationships matching specific criteria
   * @param type Optional relationship type to filter by
   * @param properties Optional properties to match
   * @param options Query options like limit, skip, etc.
   * @returns Promise resolving to matching relationships
   */
  queryRelationships(
    type?: string,
    properties?: Record<string, any>,
    options?: GraphQueryOptions
  ): Promise<Relationship[]>;
  
  /**
   * Find the shortest path between two entities
   * @param sourceId The ID of the source entity
   * @param targetId The ID of the target entity
   * @param maxDepth Maximum number of hops to consider
   * @returns Promise resolving to the path as a series of entities and relationships
   */
  findPath(
    sourceId: string,
    targetId: string,
    maxDepth?: number
  ): Promise<Array<Entity | Relationship>>;
  
  /**
   * Delete an entity and all its relationships
   * @param entityId The ID of the entity to delete
   * @returns Promise resolving when the entity is deleted
   */
  deleteEntity(entityId: string): Promise<void>;
  
  /**
   * Delete a relationship
   * @param relationshipId The ID of the relationship to delete
   * @returns Promise resolving when the relationship is deleted
   */
  deleteRelationship(relationshipId: string): Promise<void>;
  
  /**
   * Get all entities connected to a specific entity
   * @param entityId The ID of the entity
   * @param relationshipType Optional type of relationships to traverse
   * @param maxDepth Maximum depth of connections to retrieve
   * @returns Promise resolving to connected entities
   */
  getConnectedEntities(
    entityId: string,
    relationshipType?: string,
    maxDepth?: number
  ): Promise<Entity[]>;
}

/**
 * Implementation examples would include:
 * - Neo4jKnowledgeGraphService
 * - InMemoryKnowledgeGraphService
 */ 