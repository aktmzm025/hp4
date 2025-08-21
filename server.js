// server.js - MySQL 쿼리 오류 수정됨
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;

// 미들웨어 설정
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// MySQL 연결 설정
const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: 'root',
    database: 'testgame',
    charset: 'utf8mb4'
};

const pool = mysql.createPool(dbConfig);

// 데이터베이스 연결 테스트
async function testConnection() {
    try {
        const connection = await pool.getConnection();
        console.log('✅ MySQL 데이터베이스 연결 성공');
        connection.release();
    } catch (error) {
        console.error('❌ MySQL 연결 실패:', error);
    }
}

// 기존 회원가입 API
app.post('/api/signup', async (req, res) => {
    try {
        const { username, email, password, nickname, birthdate, gender, interests } = req.body;
        
        if (!username || !email || !password || !nickname) {
            return res.status(400).json({
                success: false,
                message: '필수 필드가 누락되었습니다.'
            });
        }

        const checkUserQuery = 'SELECT ID FROM UserDB WHERE ID = ?';
        const [existingUser] = await pool.execute(checkUserQuery, [username]);
        
        if (existingUser.length > 0) {
            return res.status(409).json({
                success: false,
                message: '이미 사용중인 아이디입니다.'
            });
        }

        let hashedPassword;
        try {
            const saltRounds = 10;
            hashedPassword = await bcrypt.hash(password, saltRounds);
        } catch (bcryptError) {
            console.log('⚠️ bcrypt 오류, 평문 사용:', bcryptError.message);
            hashedPassword = password;
        }

        const defaultGold = 1000;
        const defaultSkins = JSON.stringify(['SKIN_001']);
        
        const insertQuery = `INSERT INTO UserDB (ID, Password, gold, Owned_SkinID) VALUES (?, ?, ?, ?)`;
        await pool.execute(insertQuery, [username, hashedPassword, defaultGold, defaultSkins]);

        const insertPlayerQuery = `
            INSERT INTO PlayerDB (
                Player_ID, Using_Character, curr_hp, max_hp, atk, luck, 
                WhereSession, WhereStage, EventAtk, EventCurrHp, EventMaxHp, 
                Using_Skill, Own_Skill
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;
        
        const defaultCharacter = '전사';
        const defaultStats = [100, 100, 20, 8];
        const defaultSession = 'Fire';
        const defaultSkills = JSON.stringify(['SKILL_001', 'SKILL_002', 'SKILL_003', 'SKILL_004']);
        
        await pool.execute(insertPlayerQuery, [
            username, defaultCharacter, ...defaultStats, defaultSession, 1, 0, 0, 0, defaultSkills, defaultSkills
        ]);

        console.log(`✅ 새 사용자 생성: ${username}`);
        
        res.status(201).json({
            success: true,
            message: '회원가입이 완료되었습니다!',
            data: { username, gold: defaultGold, character: defaultCharacter }
        });

    } catch (error) {
        console.error('회원가입 처리 중 오류:', error);
        res.status(500).json({
            success: false,
            message: '서버 오류가 발생했습니다.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// 기존 로그인 API
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        console.log('🔍 로그인 시도:', { email, password });
        
        const loginQuery = 'SELECT * FROM UserDB WHERE ID = ?';
        const [users] = await pool.execute(loginQuery, [email]);
        
        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: '아이디 또는 비밀번호가 올바르지 않습니다.'
            });
        }
        
        const user = users[0];
        let isValidPassword;
        
        if (user.Password && user.Password.startsWith('$2b$')) {
            isValidPassword = await bcrypt.compare(password, user.Password);
        } else {
            isValidPassword = (password === user.Password);
        }
        
        if (!isValidPassword) {
            return res.status(401).json({
                success: false,
                message: '아이디 또는 비밀번호가 올바르지 않습니다.'
            });
        }
        
        let userSkins = [];
        try {
            if (user.Owned_SkinID) {
                if (typeof user.Owned_SkinID === 'string') {
                    userSkins = JSON.parse(user.Owned_SkinID);
                } else {
                    userSkins = user.Owned_SkinID;
                }
            } else {
                userSkins = ['SKIN_001'];
            }
        } catch (jsonError) {
            userSkins = ['SKIN_001'];
        }
        
        res.json({
            success: true,
            message: '로그인 성공',
            data: {
                username: user.ID,
                gold: user.gold || 1000,
                skins: userSkins
            }
        });

    } catch (error) {
        console.error('로그인 처리 중 오류:', error);
        res.status(500).json({
            success: false,
            message: '서버 오류가 발생했습니다.'
        });
    }
});

// ===== 🔧 수정된 커뮤니티 API =====

// 게시글 목록 조회 API (수정됨)
app.get('/api/posts', async (req, res) => {
    try {
        const { category = 'all', page = 1, limit = 10, sort = 'latest' } = req.query;
        
        // 파라미터를 정수로 변환
        const pageNum = parseInt(page) || 1;
        const limitNum = parseInt(limit) || 10;
        const offset = (pageNum - 1) * limitNum;
        
        console.log('📋 게시글 조회 요청:', { category, page: pageNum, limit: limitNum, sort, offset });
        
        let whereClause = 'WHERE p.is_deleted = FALSE';
        let whereParams = [];
        
        if (category !== 'all') {
            whereClause += ' AND p.category = ?';
            whereParams.push(category);
        }
        
        let orderClause = '';
        switch (sort) {
            case 'popular':
                orderClause = 'ORDER BY p.likes DESC, p.views DESC';
                break;
            case 'views':
                orderClause = 'ORDER BY p.views DESC';
                break;
            default:
                orderClause = 'ORDER BY p.created_at DESC';
        }
        
        // 게시글 조회 쿼리
        const postsQuery = `
            SELECT 
                p.post_id, p.user_id, p.category, p.title, p.content,
                p.views, p.likes, p.created_at, p.updated_at,
                (SELECT COUNT(*) FROM Comments c WHERE c.post_id = p.post_id AND c.is_deleted = FALSE) as comment_count
            FROM Posts p
            ${whereClause}
            ${orderClause}
            LIMIT ${limitNum} OFFSET ${offset}
        `;
        
        console.log('🔍 실행할 쿼리:', postsQuery);
        console.log('🔍 WHERE 파라미터:', whereParams);
        
        const [posts] = await pool.execute(postsQuery, whereParams);
        
        // 총 게시글 수 조회
        const countQuery = `SELECT COUNT(*) as total FROM Posts p ${whereClause}`;
        const [countResult] = await pool.execute(countQuery, whereParams);
        
        const totalPosts = countResult[0].total;
        const totalPages = Math.ceil(totalPosts / limitNum);
        
        console.log('📊 조회 결과:', { 
            posts: posts.length, 
            totalPosts, 
            totalPages, 
            currentPage: pageNum 
        });
        
        res.json({
            success: true,
            data: {
                posts: posts.map(post => ({
                    ...post,
                    content: post.content.length > 100 ? 
                        post.content.substring(0, 100) + '...' : 
                        post.content
                })),
                pagination: {
                    current_page: pageNum,
                    total_pages: totalPages,
                    total_posts: totalPosts,
                    has_next: totalPosts > (pageNum * limitNum)
                }
            }
        });

    } catch (error) {
        console.error('❌ 게시글 목록 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '게시글을 불러오는데 실패했습니다.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// 게시글 상세 조회 API (수정됨)
app.get('/api/posts/:postId', async (req, res) => {
    try {
        const { postId } = req.params;
        const postIdNum = parseInt(postId);
        
        if (isNaN(postIdNum)) {
            return res.status(400).json({
                success: false,
                message: '올바른 게시글 ID가 아닙니다.'
            });
        }
        
        console.log('📄 게시글 상세 조회:', postIdNum);
        
        // 조회수 증가
        await pool.execute('UPDATE Posts SET views = views + 1 WHERE post_id = ?', [postIdNum]);
        
        // 게시글 조회
        const postQuery = `
            SELECT post_id, user_id, category, title, content, views, likes, created_at, updated_at
            FROM Posts 
            WHERE post_id = ? AND is_deleted = FALSE
        `;
        const [posts] = await pool.execute(postQuery, [postIdNum]);
        
        if (posts.length === 0) {
            return res.status(404).json({
                success: false,
                message: '게시글을 찾을 수 없습니다.'
            });
        }
        
        // 댓글 조회
        const commentsQuery = `
            SELECT comment_id, user_id, content, likes, created_at, parent_comment_id
            FROM Comments 
            WHERE post_id = ? AND is_deleted = FALSE
            ORDER BY created_at ASC
        `;
        const [comments] = await pool.execute(commentsQuery, [postIdNum]);
        
        console.log('✅ 게시글 조회 성공:', { postId: postIdNum, comments: comments.length });
        
        res.json({
            success: true,
            data: {
                post: posts[0],
                comments: comments
            }
        });

    } catch (error) {
        console.error('❌ 게시글 상세 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '게시글을 불러오는데 실패했습니다.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// 게시글 작성 API (수정됨)
app.post('/api/posts', async (req, res) => {
    try {
        const { user_id, category, title, content } = req.body;
        
        console.log('✏️ 게시글 작성 요청:', { user_id, category, title: title?.substring(0, 20) + '...' });
        
        if (!user_id || !category || !title || !content) {
            return res.status(400).json({
                success: false,
                message: '모든 필드를 입력해주세요.'
            });
        }
        
        // 사용자 존재 확인
        const userCheck = await pool.execute('SELECT ID FROM UserDB WHERE ID = ?', [user_id]);
        if (userCheck[0].length === 0) {
            return res.status(401).json({
                success: false,
                message: '로그인이 필요합니다.'
            });
        }
        
        const insertQuery = `
            INSERT INTO Posts (user_id, category, title, content, created_at)
            VALUES (?, ?, ?, ?, NOW())
        `;
        
        const [result] = await pool.execute(insertQuery, [user_id, category, title, content]);
        
        console.log('✅ 게시글 작성 성공:', { postId: result.insertId, user_id });
        
        res.status(201).json({
            success: true,
            message: '게시글이 성공적으로 작성되었습니다.',
            data: {
                post_id: result.insertId
            }
        });

    } catch (error) {
        console.error('❌ 게시글 작성 오류:', error);
        res.status(500).json({
            success: false,
            message: '게시글 작성에 실패했습니다.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// 댓글 작성 API (수정됨)
app.post('/api/comments', async (req, res) => {
    try {
        const { post_id, user_id, content, parent_comment_id = null } = req.body;
        
        console.log('💬 댓글 작성 요청:', { post_id, user_id, content: content?.substring(0, 20) + '...' });
        
        if (!post_id || !user_id || !content) {
            return res.status(400).json({
                success: false,
                message: '필수 필드가 누락되었습니다.'
            });
        }
        
        const postIdNum = parseInt(post_id);
        if (isNaN(postIdNum)) {
            return res.status(400).json({
                success: false,
                message: '올바른 게시글 ID가 아닙니다.'
            });
        }
        
        const insertQuery = `
            INSERT INTO Comments (post_id, user_id, content, parent_comment_id, created_at)
            VALUES (?, ?, ?, ?, NOW())
        `;
        
        const [result] = await pool.execute(insertQuery, [postIdNum, user_id, content, parent_comment_id]);
        
        console.log('✅ 댓글 작성 성공:', { commentId: result.insertId, postId: postIdNum });
        
        res.status(201).json({
            success: true,
            message: '댓글이 성공적으로 작성되었습니다.',
            data: {
                comment_id: result.insertId
            }
        });

    } catch (error) {
        console.error('❌ 댓글 작성 오류:', error);
        res.status(500).json({
            success: false,
            message: '댓글 작성에 실패했습니다.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// 좋아요/좋아요 취소 API (수정됨)
app.post('/api/likes', async (req, res) => {
    try {
        const { user_id, post_id, comment_id } = req.body;
        
        console.log('👍 좋아요 요청:', { user_id, post_id, comment_id });
        
        if (!user_id || (!post_id && !comment_id)) {
            return res.status(400).json({
                success: false,
                message: '필수 정보가 누락되었습니다.'
            });
        }
        
        let checkQuery, checkParams, tableName, idField, targetId;
        
        if (post_id) {
            const postIdNum = parseInt(post_id);
            if (isNaN(postIdNum)) {
                return res.status(400).json({
                    success: false,
                    message: '올바른 게시글 ID가 아닙니다.'
                });
            }
            checkQuery = 'SELECT like_id FROM Likes WHERE user_id = ? AND post_id = ?';
            checkParams = [user_id, postIdNum];
            tableName = 'Posts';
            idField = 'post_id';
            targetId = postIdNum;
        } else {
            const commentIdNum = parseInt(comment_id);
            if (isNaN(commentIdNum)) {
                return res.status(400).json({
                    success: false,
                    message: '올바른 댓글 ID가 아닙니다.'
                });
            }
            checkQuery = 'SELECT like_id FROM Likes WHERE user_id = ? AND comment_id = ?';
            checkParams = [user_id, commentIdNum];
            tableName = 'Comments';
            idField = 'comment_id';
            targetId = commentIdNum;
        }
        
        const [existingLike] = await pool.execute(checkQuery, checkParams);
        
        if (existingLike.length > 0) {
            // 좋아요 취소
            await pool.execute('DELETE FROM Likes WHERE like_id = ?', [existingLike[0].like_id]);
            await pool.execute(`UPDATE ${tableName} SET likes = GREATEST(likes - 1, 0) WHERE ${idField} = ?`, [targetId]);
            
            console.log('✅ 좋아요 취소 성공');
            
            res.json({
                success: true,
                message: '좋아요가 취소되었습니다.',
                liked: false
            });
        } else {
            // 좋아요 추가
            const insertQuery = post_id 
                ? 'INSERT INTO Likes (user_id, post_id, created_at) VALUES (?, ?, NOW())'
                : 'INSERT INTO Likes (user_id, comment_id, created_at) VALUES (?, ?, NOW())';
            
            await pool.execute(insertQuery, checkParams);
            await pool.execute(`UPDATE ${tableName} SET likes = likes + 1 WHERE ${idField} = ?`, [targetId]);
            
            console.log('✅ 좋아요 추가 성공');
            
            res.json({
                success: true,
                message: '좋아요가 추가되었습니다.',
                liked: true
            });
        }

    } catch (error) {
        console.error('❌ 좋아요 처리 오류:', error);
        res.status(500).json({
            success: false,
            message: '좋아요 처리에 실패했습니다.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// 커뮤니티 통계 API (수정됨)
app.get('/api/community/stats', async (req, res) => {
    try {
        console.log('📊 커뮤니티 통계 조회');
        
        const [postsCount] = await pool.execute('SELECT COUNT(*) as count FROM Posts WHERE is_deleted = FALSE');
        const [commentsCount] = await pool.execute('SELECT COUNT(*) as count FROM Comments WHERE is_deleted = FALSE');
        const [usersCount] = await pool.execute('SELECT COUNT(*) as count FROM UserDB');
        const [todayPosts] = await pool.execute('SELECT COUNT(*) as count FROM Posts WHERE DATE(created_at) = CURDATE() AND is_deleted = FALSE');
        
        const stats = {
            total_posts: postsCount[0].count,
            total_comments: commentsCount[0].count,
            total_users: usersCount[0].count,
            today_posts: todayPosts[0].count,
            online_users: Math.floor(Math.random() * 100) + 50 // 시뮬레이션
        };
        
        console.log('✅ 통계 조회 성공:', stats);
        
        res.json({
            success: true,
            data: stats
        });

    } catch (error) {
        console.error('❌ 커뮤니티 통계 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '통계를 불러오는데 실패했습니다.',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// ===== 기존 API들 =====
app.post('/api/check-username', async (req, res) => {
    try {
        const { username } = req.body;
        
        if (!username) {
            return res.status(400).json({
                success: false,
                message: '아이디를 입력해주세요.'
            });
        }

        const checkQuery = 'SELECT ID FROM UserDB WHERE ID = ?';
        const [result] = await pool.execute(checkQuery, [username]);
        
        const isAvailable = result.length === 0;
        
        res.json({
            success: true,
            available: isAvailable,
            message: isAvailable ? '사용 가능한 아이디입니다.' : '이미 사용중인 아이디입니다.'
        });

    } catch (error) {
        console.error('아이디 중복 확인 오류:', error);
        res.status(500).json({
            success: false,
            message: '서버 오류가 발생했습니다.'
        });
    }
});

app.post('/api/check-nickname', async (req, res) => {
    try {
        const { nickname } = req.body;
        
        const forbiddenNicknames = ['관리자', '운영자', 'admin', 'administrator'];
        const isAvailable = !forbiddenNicknames.includes(nickname.toLowerCase());
        
        res.json({
            success: true,
            available: isAvailable,
            message: isAvailable ? '사용 가능한 닉네임입니다.' : '사용할 수 없는 닉네임입니다.'
        });

    } catch (error) {
        console.error('닉네임 중복 확인 오류:', error);
        res.status(500).json({
            success: false,
            message: '서버 오류가 발생했습니다.'
        });
    }
});

app.post('/api/send-verification', async (req, res) => {
    try {
        const { email } = req.body;
        
        const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
        
        console.log(`📧 인증코드 발송: ${email} -> ${verificationCode}`);
        
        res.json({
            success: true,
            message: '인증메일이 발송되었습니다.',
            verificationCode: process.env.NODE_ENV === 'development' ? verificationCode : undefined
        });

    } catch (error) {
        console.error('이메일 인증 발송 오류:', error);
        res.status(500).json({
            success: false,
            message: '이메일 발송에 실패했습니다.'
        });
    }
});

app.get('/api/debug/users', async (req, res) => {
    try {
        const [users] = await pool.execute('SELECT ID, Password, gold, Owned_SkinID FROM UserDB');
        res.json({ 
            success: true, 
            users: users.map(user => ({
                ...user,
                Password: user.Password ? (user.Password.startsWith('$2b$') ? 'bcrypt해싱됨' : '평문') : '없음'
            }))
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 정적 파일 서빙
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 서버 시작
app.listen(PORT, () => {
    console.log(`🚀 서버가 포트 ${PORT}에서 시작되었습니다.`);
    console.log(`📡 API 엔드포인트: http://localhost:${PORT}/api`);
    testConnection();
});

process.on('uncaughtException', (error) => {
    console.error('처리되지 않은 예외:', error);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('처리되지 않은 Promise 거부:', reason);
    process.exit(1);
});

module.exports = app;