import Box2D from '../vendor/box2dweb-2.1.0-b/box2d.js';

const { b2World, b2Body, b2BodyDef, b2FixtureDef, b2ContactListener } = Box2D.Dynamics;
const { b2PolygonShape, b2CircleShape } = Box2D.Collision.Shapes;
const { b2RevoluteJointDef } = Box2D.Dynamics.Joints;
export const Vec = Box2D.Common.Math.b2Vec2;
export const STEP = 1 / 120;

// All five boards use the same 16 × 10 metre playfield and fixed physics timestep.
export class Workshop {
    constructor(gravity = 10) {
        this.world = new b2World(new Vec(0, gravity), true);
        this.pieces = [];
        this.marks = [];
        this.time = 0;
        this.running = false;
        this.outcome = null;
        this.notes = [];
        this.hits = [];
        const listener = new b2ContactListener();
        listener.BeginContact = contact => {
            const a = contact.GetFixtureA().GetBody().GetUserData();
            const b = contact.GetFixtureB().GetBody().GetUserData();
            if (a?.sensor) this.hits.push([a,b]);
            if (b?.sensor) this.hits.push([b,a]);
        };
        this.world.SetContactListener(listener);
    }
    piece(kind, x, y, w, h, options = {}) {
        const p = {kind,x,y,w,h,...options};
        const def = new b2BodyDef();
        def.type = p.dynamic ? b2Body.b2_dynamicBody : p.kinematic ? b2Body.b2_kinematicBody : b2Body.b2_staticBody;
        def.position.Set(x,y);
        def.angle = p.angle || 0;
        def.bullet = !!p.bullet;
        def.angularDamping = p.damping || 0;
        p.body = p.parent ? p.parent.body : this.world.CreateBody(def);
        const fix = new b2FixtureDef();
        if (p.circle) fix.shape = new b2CircleShape(w/2);
        else {
            fix.shape = new b2PolygonShape();
            if (p.local) fix.shape.SetAsOrientedBox(w/2,h/2,new Vec(...p.local),0);
            else fix.shape.SetAsBox(w/2,h/2);
        }
        fix.density = p.mass ? p.mass/(w*h) : 1;
        fix.friction = p.friction ?? .55;
        fix.restitution = p.bounce || 0;
        fix.isSensor = !!p.sensor;
        p.body.CreateFixture(fix);
        if (!p.parent) p.body.SetUserData(p);
        this.pieces.push(p);
        return p;
    }
    hinge(body, anchor, x, y, limit) {
        const joint = new b2RevoluteJointDef();
        joint.Initialize(anchor || this.world.GetGroundBody(), body, new Vec(x,y));
        if (limit) { joint.enableLimit=true; joint.lowerAngle=-limit; joint.upperAngle=limit; }
        return this.world.CreateJoint(joint);
    }
    launch() {
        this.running = true;
        this.time = 0;
        this.release?.();
    }
    step() {
        if (this.outcome || (!this.running && !this.preview)) return;
        this.beforeStep?.();
        this.hits.length = 0;
        this.world.Step(STEP, 8, 4);
        this.world.ClearForces();
        if (this.running) { this.time += STEP; this.check(); }
    }
    finish(win, message) { this.outcome = {win, message}; }
}
