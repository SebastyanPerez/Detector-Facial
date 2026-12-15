from sqlalchemy.orm import Session, joinedload
from app.models.user import User


class UserRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_all(self, owner_id: str):
        return (
            self.db.query(User)
            .options(joinedload(User.department))
            .filter(User.owner_id == owner_id)
            .all()
        )

    def create(self, user_obj: User):
        self.db.add(user_obj)
        self.db.commit()
        self.db.refresh(user_obj)
        return user_obj

    def get_by_id_and_owner(self, user_id: str, owner_id: str):
        return (
            self.db.query(User)
            .filter(User.id == user_id, User.owner_id == owner_id)
            .first()
        )

    def get_by_name_and_owner(self, name: str, owner_id: str):
        return (
            self.db.query(User)
            .filter(User.name == name, User.owner_id == owner_id)
            .first()
        )

    def get_by_name_and_owner_for_update(self, name: str, owner_id: str):
        return (
            self.db.query(User)
            .filter(User.name == name, User.owner_id == owner_id)
            .with_for_update()
            .first()
        )

    def delete(self, user_obj: User):
        self.db.delete(user_obj)
        self.db.commit()
        return True
