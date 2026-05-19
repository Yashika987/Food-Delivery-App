// Switch to restaurant_db
db = db.getSiblingDB('restaurant_db');

// Create collections with validation
db.createCollection('restaurants', {
    validator: {
        $jsonSchema: {
            bsonType: 'object',
            required: ['owner_id', 'name', 'address', 'cuisine_type'],
            properties: {
                owner_id: { bsonType: 'string' },
                name: { bsonType: 'string' },
                address: {
                    bsonType: 'object',
                    required: ['street', 'city', 'lat', 'lng'],
                    properties: {
                        street: { bsonType: 'string' },
                        city: { bsonType: 'string' },
                        state: { bsonType: 'string' },
                        zip: { bsonType: 'string' },
                        lat: { bsonType: 'double' },
                        lng: { bsonType: 'double' }
                    }
                },
                cuisine_type: { bsonType: 'array', items: { bsonType: 'string' } },
                is_open: { bsonType: 'bool' },
                rating: { bsonType: 'double' },
                menu: {
                    bsonType: 'array',
                    items: {
                        bsonType: 'object',
                        required: ['name', 'price', 'category'],
                        properties: {
                            name: { bsonType: 'string' },
                            description: { bsonType: 'string' },
                            price: { bsonType: 'double' },
                            category: { bsonType: 'string' },
                            image_url: { bsonType: 'string' },
                            is_available: { bsonType: 'bool' }
                        }
                    }
                }
            }
        }
    }
});

// Create indexes
db.restaurants.createIndex({ owner_id: 1 });
db.restaurants.createIndex({ 'address.city': 1 });
db.restaurants.createIndex({ cuisine_type: 1 });
db.restaurants.createIndex({ is_open: 1 });
db.restaurants.createIndex({ 'address.lat': 1, 'address.lng': 1 });

// Insert sample restaurant
db.restaurants.insertOne({
    owner_id: 'sample-owner-id',
    name: 'Pizza Palace',
    address: {
        street: '123 Main St',
        city: 'New York',
        state: 'NY',
        zip: '10001',
        lat: 40.7128,
        lng: -74.0060
    },
    cuisine_type: ['Italian', 'Pizza'],
    is_open: true,
    rating: 4.5,
    menu: [
        {
            name: 'Margherita Pizza',
            description: 'Classic tomato and mozzarella',
            price: 12.99,
            category: 'Pizza',
            image_url: '',
            is_available: true
        },
        {
            name: 'Pepperoni Pizza',
            description: 'Loaded with pepperoni',
            price: 14.99,
            category: 'Pizza',
            image_url: '',
            is_available: true
        },
        {
            name: 'Caesar Salad',
            description: 'Fresh romaine with caesar dressing',
            price: 8.99,
            category: 'Salad',
            image_url: '',
            is_available: true
        }
    ]
});

print('MongoDB initialized: restaurant_db created with sample data');
