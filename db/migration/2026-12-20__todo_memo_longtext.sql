-- 투두 메모가 길이 지정 없는 @Lob이어서 tinytext(최대 255바이트)로 생성되어, 300자 제한 전에 저장되지 않았다.
-- 엔티티는 longtext로 매핑했지만 ddl-auto: update는 기존 컬럼 타입을 바꾸지 않으므로,
-- 기존 DB에서는 deploy 반영 전에 이 SQL을 먼저 실행해야 한다.

ALTER TABLE todos
    MODIFY COLUMN memo LONGTEXT NULL;

ALTER TABLE todo_instances
    MODIFY COLUMN memo LONGTEXT NULL;
